using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Realtime;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Convites pra entrar num projeto. Quem convida é o dono, ou um admin com a
// permissão "Pode convidar pessoas". Só dá pra convidar quem já é colaborador
// de quem está convidando, e a pessoa só entra depois de aceitar.
public class ProjectInviteService
{
    private static string InviteNotFound => T("Convite não encontrado.");

    private readonly AppDbContext _db;
    private readonly IBoardNotifier _notifier;
    private readonly ILogger<ProjectInviteService> _logger;

    public ProjectInviteService(AppDbContext db, IBoardNotifier notifier, ILogger<ProjectInviteService> logger)
    {
        _db = db;
        _notifier = notifier;
        _logger = logger;
    }

    // os que eu recebi, do mais novo pro mais antigo
    public async Task<List<ProjectInviteResponse>> ListReceivedAsync(int userId)
    {
        var rows = await (
            from invite in _db.ProjectInvites
            join project in _db.Projects on invite.ProjectId equals project.Id
            join inviter in _db.Users on invite.InviterId equals inviter.Id
            where invite.InviteeId == userId
            orderby invite.CreatedAt descending
            select new
            {
                Invite = invite,
                project.Name,
                project.Color,
                project.Style,
                InviterName = inviter.Name,
                inviter.DisplayName,
                inviter.AvatarColor,
                inviter.PhotoId,
            }).AsNoTracking().ToListAsync();

        return rows.Select(r => new ProjectInviteResponse(
            r.Invite.Id,
            r.Invite.ProjectId,
            r.Name,
            r.Color,
            r.Style,
            r.Invite.InviterId,
            CollabRules.PublicName(r.InviterName, r.DisplayName),
            AvatarResponse.From(r.InviterName, r.AvatarColor, r.PhotoId),
            r.Invite.CreatedAt)).ToList();
    }

    public async Task SendAsync(int userId, int projectId, int inviteeId)
    {
        var access = await _db.GetAccessAsync(userId, projectId);
        if (access.IsMain) throw new BadRequestException(T("O projeto principal é pessoal e não pode ser compartilhado."));
        access.EnsureCanInvite();

        var collaborates = await _db.Collaborations.AnyAsync(c => c.AcceptedAt != null
            && ((c.RequesterId == userId && c.AddresseeId == inviteeId)
                || (c.RequesterId == inviteeId && c.AddresseeId == userId)));
        if (!collaborates) throw new BadRequestException(T("Você só pode convidar os seus colaboradores."));

        if (access.PeopleIds.Contains(inviteeId)) throw new ConflictException(T("Essa pessoa já está no projeto."));
        if (await _db.ProjectInvites.AnyAsync(i => i.ProjectId == projectId && i.InviteeId == inviteeId))
            throw new ConflictException(T("Essa pessoa já foi convidada e ainda não respondeu."));

        _db.ProjectInvites.Add(new ProjectInvite { ProjectId = projectId, InviterId = userId, InviteeId = inviteeId });
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // dois admins convidaram no mesmo instante: o índice único deixou passar um só
            throw new ConflictException(T("Essa pessoa já foi convidada e ainda não respondeu."));
        }

        _notifier.InvitesChanged(inviteeId);
        _notifier.ProjectsChanged(access.PeopleIds);

        _logger.LogInformation(
            "Usuário {UserId} convidou {InviteeId} para o projeto {ProjectId}", userId, inviteeId, projectId);
    }

    // só quem foi convidado aceita. Entra como membro comum, com todas as colunas
    // liberadas; as permissões o dono ajusta depois
    public async Task AcceptAsync(int userId, int inviteId)
    {
        var invite = await _db.ProjectInvites.FirstOrDefaultAsync(i => i.Id == inviteId && i.InviteeId == userId)
            ?? throw new NotFoundException(InviteNotFound);

        // as duas coisas num SaveChanges só: ou entra e o convite some, ou nada muda
        _db.ProjectMembers.Add(new ProjectMember { ProjectId = invite.ProjectId, UserId = userId });
        _db.ProjectInvites.Remove(invite);
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // clique duplo, ou o convite foi cancelado neste instante
            throw new NotFoundException(InviteNotFound);
        }

        var access = await _db.GetAccessAsync(userId, invite.ProjectId);
        _notifier.InvitesChanged(userId);
        _notifier.ProjectsChanged(access.PeopleIds);

        _logger.LogInformation("Usuário {UserId} entrou no projeto {ProjectId}", userId, invite.ProjectId);
    }

    // quem recebeu recusa; quem mandou, ou quem pode convidar no projeto, cancela
    public async Task RemoveAsync(int userId, int inviteId)
    {
        var invite = await _db.ProjectInvites.FirstOrDefaultAsync(i => i.Id == inviteId)
            ?? throw new NotFoundException(InviteNotFound);

        if (invite.InviteeId != userId)
        {
            var access = await _db.GetAccessAsync(userId, invite.ProjectId, InviteNotFound);
            access.EnsureCanInvite();
        }

        // ExecuteDelete: se alguém já apagou neste instante, não é erro
        await _db.ProjectInvites.Where(i => i.Id == inviteId).ExecuteDeleteAsync();

        _notifier.InvitesChanged(invite.InviteeId);
        _notifier.ProjectsChanged(await PeopleOfAsync(invite.ProjectId));

        _logger.LogInformation("Convite {InviteId} removido pelo usuário {UserId}", inviteId, userId);
    }

    private async Task<List<int>> PeopleOfAsync(int projectId) =>
        await _db.Projects.Where(p => p.Id == projectId).Select(p => p.OwnerId)
            .Concat(_db.ProjectMembers.Where(m => m.ProjectId == projectId).Select(m => m.UserId))
            .ToListAsync();
}
