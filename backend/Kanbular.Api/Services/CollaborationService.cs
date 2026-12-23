using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Realtime;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Colaboradores: o código de cada um, os pedidos (enviar, aceitar, recusar)
// e a lista de quem colabora com quem.
public class CollaborationService
{
    private static string CodeNotFound => T("Nenhum usuário com esse código");

    private readonly AppDbContext _db;
    private readonly IBoardNotifier _notifier;
    private readonly ILogger<CollaborationService> _logger;

    public CollaborationService(AppDbContext db, IBoardNotifier notifier, ILogger<CollaborationService> logger)
    {
        _db = db;
        _notifier = notifier;
        _logger = logger;
    }

    // ---------- o meu código ----------

    // o código de quem está logado; na primeira vez, cria um
    public async Task<CollabCodeResponse> GetCodeAsync(int userId)
    {
        var user = await FindUserAsync(userId);

        if (user.CollabCode is null)
        {
            await AssignNewCodeAsync(user);
            _logger.LogInformation("Usuário {UserId} ganhou o primeiro código de colaboração", userId);
        }

        return new CollabCodeResponse(user.CollabCode!);
    }

    // troca por um código novo: o antigo (e o QR dele) para de funcionar
    public async Task<CollabCodeResponse> RegenerateCodeAsync(int userId)
    {
        var user = await FindUserAsync(userId);
        await AssignNewCodeAsync(user);

        _logger.LogInformation("Usuário {UserId} gerou um novo código de colaboração", userId);
        return new CollabCodeResponse(user.CollabCode!);
    }

    // Sorteia até achar um código que ninguém usa. Com 850 bilhões de
    // combinações, quase sempre o primeiro já serve; o índice único do banco
    // é a garantia final (ver AppDbContext).
    private async Task AssignNewCodeAsync(User user)
    {
        string code;
        do
        {
            code = CollabRules.NewCode();
        }
        while (await _db.Users.AnyAsync(u => u.CollabCode == code));

        user.CollabCode = code;
        await _db.SaveChangesAsync();
    }

    // ---------- pedidos ----------

    // de quem é o código: a tela do QR pergunta "Enviar para Ana?" antes de enviar
    public async Task<CollabInviteResponse> GetInviteAsync(int userId, string code)
    {
        var target = await FindByCodeAsync(userId, code);
        return new CollabInviteResponse(
            CollabRules.PublicName(target.Name, target.DisplayName),
            AvatarResponse.From(target.Name, target.AvatarColor, target.PhotoId));
    }

    public Task<SendCollabResponse> SendRequestAsync(int userId, string code) =>
        SendRequestAsync(userId, code, firstTry: true);

    private async Task<SendCollabResponse> SendRequestAsync(int userId, string code, bool firstTry)
    {
        var target = await FindByCodeAsync(userId, code);
        var name = CollabRules.PublicName(target.Name, target.DisplayName);

        // já existe algo entre os dois, em qualquer direção?
        var existing = await _db.Collaborations.FirstOrDefaultAsync(c =>
            (c.RequesterId == userId && c.AddresseeId == target.Id) ||
            (c.RequesterId == target.Id && c.AddresseeId == userId));

        if (existing is not null)
        {
            if (existing.AcceptedAt is not null)
                throw new ConflictException(T($"Você e {name} já são colaboradores"));

            if (existing.RequesterId == userId)
                throw new ConflictException(T($"Você já enviou uma solicitação para {name}"));

            // a outra pessoa já tinha pedido: os dois querem, então aceita
            existing.AcceptedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
            _notifier.CollaboratorsChanged(userId, target.Id);

            _logger.LogInformation("Usuários {UserId} e {OtherId} viraram colaboradores (pedido mútuo)", userId, target.Id);
            return new SendCollabResponse(name, Accepted: true);
        }

        _db.Collaborations.Add(new Collaboration { RequesterId = userId, AddresseeId = target.Id });
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException) when (firstTry)
        {
            // Clique duplo, ou os dois pediram no mesmo instante: o índice único só
            // deixou um entrar. De novo, agora ele aparece na consulta lá de cima.
            _db.ChangeTracker.Clear();
            return await SendRequestAsync(userId, code, firstTry: false);
        }
        _notifier.CollaboratorsChanged(userId, target.Id);

        _logger.LogInformation("Usuário {UserId} pediu colaboração ao usuário {OtherId}", userId, target.Id);
        return new SendCollabResponse(name, Accepted: false);
    }

    // só quem recebeu o pedido pode aceitar
    public async Task AcceptAsync(int userId, int requestId)
    {
        var request = await _db.Collaborations.FirstOrDefaultAsync(c =>
            c.Id == requestId && c.AddresseeId == userId && c.AcceptedAt == null)
            ?? throw new NotFoundException(T("Solicitação não encontrada"));

        request.AcceptedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        _notifier.CollaboratorsChanged(request.RequesterId, request.AddresseeId);

        _logger.LogInformation("Usuário {UserId} aceitou a solicitação {RequestId}", userId, requestId);
    }

    // Apaga o pedido ou a colaboração. Serve pros três casos: quem recebeu
    // recusa, quem enviou cancela, ou qualquer um dos dois desfaz a colaboração.
    public async Task RemoveAsync(int userId, int requestId)
    {
        var request = await _db.Collaborations.FirstOrDefaultAsync(c =>
            c.Id == requestId && (c.RequesterId == userId || c.AddresseeId == userId))
            ?? throw new NotFoundException(T("Solicitação não encontrada"));

        _db.Collaborations.Remove(request);

        // desfez a colaboração: cada um sai dos projetos que o outro é dono
        // (projetos de uma terceira pessoa ficam: quem decide é o dono deles)
        var a = request.RequesterId;
        var b = request.AddresseeId;
        var memberships = await _db.ProjectMembers
            .Where(m =>
                (m.UserId == a && _db.Projects.Any(p => p.Id == m.ProjectId && p.OwnerId == b)) ||
                (m.UserId == b && _db.Projects.Any(p => p.Id == m.ProjectId && p.OwnerId == a)))
            .ToListAsync();
        _db.ProjectMembers.RemoveRange(memberships);

        // e os convites de projeto sem resposta entre os dois deixam de valer.
        // Quem saiu de um projeto também não pode deixar convites dele pra trás
        var membershipIds = memberships.Select(m => m.Id).ToList();
        var invites = await _db.ProjectInvites
            .Where(i => (i.InviterId == a && i.InviteeId == b)
                || (i.InviterId == b && i.InviteeId == a)
                || _db.ProjectMembers.Any(m => membershipIds.Contains(m.Id)
                    && m.ProjectId == i.ProjectId && m.UserId == i.InviterId))
            .ToListAsync();
        _db.ProjectInvites.RemoveRange(invites);

        await _db.SaveChangesAsync();

        // as tarefas de quem saiu ficam sem responsável
        foreach (var membership in memberships)
            await _db.Tasks
                .Where(t => t.ProjectId == membership.ProjectId && t.AssigneeId == membership.UserId)
                .ExecuteUpdateAsync(s => s.SetProperty(t => t.AssigneeId, (int?)null));

        _notifier.CollaboratorsChanged(a, b);
        foreach (var membership in memberships)
            _notifier.RemovedFromProject(membership.ProjectId, [membership.UserId]);
        foreach (var inviteeId in invites.Select(i => i.InviteeId).Distinct())
            _notifier.InvitesChanged(inviteeId);
        await NotifyPeopleOfAsync(
            [.. memberships.Select(m => m.ProjectId), .. invites.Select(i => i.ProjectId)]);

        _logger.LogInformation("Usuário {UserId} removeu a solicitação/colaboração {RequestId}", userId, requestId);
    }

    // ---------- listas ----------

    // colaboradores, pedidos recebidos e pedidos enviados, numa ida só
    public async Task<CollabOverviewResponse> GetOverviewAsync(int userId)
    {
        var links = await _db.Collaborations
            .Where(c => c.RequesterId == userId || c.AddresseeId == userId)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync();

        // a "outra pessoa" de cada linha: se eu pedi, é quem recebeu; senão, quem pediu
        var otherIds = links.Select(c => c.RequesterId == userId ? c.AddresseeId : c.RequesterId).ToList();

        // Todos os projetos de que eu participo (sou dono ou membro), cada um
        // com quem mais está nele. Os "em comum" com alguém são os que têm a
        // pessoa como dona ou como membro.
        var myProjects = await _db.Projects
            .Where(p => p.OwnerId == userId || _db.ProjectMembers.Any(m => m.ProjectId == p.Id && m.UserId == userId))
            .OrderBy(p => p.Name)
            .Select(p => new
            {
                p.Id,
                p.Name,
                p.Color,
                p.Style,
                p.OwnerId,
                Members = _db.ProjectMembers
                    .Where(m => m.ProjectId == p.Id)
                    .Select(m => new
                    {
                        m.UserId,
                        m.AddedAt,
                        m.IsAdmin,
                        BlockedColumnIds = _db.MemberBlockedColumns
                            .Where(b => b.ProjectMemberId == m.Id)
                            .Select(b => b.ColumnId)
                            .ToList(),
                    })
                    .ToList(),
            })
            .ToListAsync();

        // nome e avatar dos colaboradores e dos donos dos projetos (que podem ser outras pessoas)
        var peopleIds = otherIds.Concat(myProjects.Select(p => p.OwnerId)).Distinct().ToList();
        var people = await _db.Users.Where(u => peopleIds.Contains(u.Id)).ToPublicPeopleAsync();

        List<SharedProjectResponse> SharedWith(int otherId) => myProjects
            .Where(p => p.OwnerId == otherId || p.Members.Any(m => m.UserId == otherId))
            .Select(p =>
            {
                var mine = p.OwnerId == userId;
                var member = p.Members.FirstOrDefault(m => m.UserId == otherId);
                return new SharedProjectResponse(
                    p.Id,
                    p.Name,
                    p.Color,
                    p.Style,
                    mine,
                    Owner: people[p.OwnerId].Name,
                    MemberSince: member?.AddedAt,
                    IsAdmin: mine && member is { IsAdmin: true },
                    BlockedColumnIds: mine && member is not null ? member.BlockedColumnIds : []);
            })
            .ToList();

        CollabPersonResponse ToPerson(Collaboration c)
        {
            var otherId = c.RequesterId == userId ? c.AddresseeId : c.RequesterId;
            var (name, avatar) = people[otherId];
            var projects = c.AcceptedAt is null ? [] : SharedWith(otherId);
            return new CollabPersonResponse(c.Id, otherId, name, avatar, c.AcceptedAt ?? c.CreatedAt, projects);
        }

        return new CollabOverviewResponse(
            Collaborators: links.Where(c => c.AcceptedAt is not null).Select(ToPerson).ToList(),
            Received: links.Where(c => c.AcceptedAt is null && c.AddresseeId == userId).Select(ToPerson).ToList(),
            Sent: links.Where(c => c.AcceptedAt is null && c.RequesterId == userId).Select(ToPerson).ToList());
    }

    // ---------- ajudantes ----------

    // a lista de pessoas destes projetos mudou: avisa quem ficou neles
    private async Task NotifyPeopleOfAsync(List<int> projectIds)
    {
        if (projectIds.Count == 0) return;

        var people = await _db.Projects.Where(p => projectIds.Contains(p.Id)).Select(p => p.OwnerId)
            .Union(_db.ProjectMembers.Where(m => projectIds.Contains(m.ProjectId)).Select(m => m.UserId))
            .ToListAsync();
        _notifier.ProjectsChanged(people);
    }

    private async Task<User> FindUserAsync(int userId) =>
        await _db.Users.FindAsync(userId) ?? throw new UnauthorizedException(T("A conta não existe mais."));

    // o dono do código (que não pode ser a própria pessoa)
    private async Task<User> FindByCodeAsync(int userId, string? code)
    {
        var normalized = CollabRules.NormalizeCode(code);
        if (CollabRules.ValidateCode(normalized) is { } error) throw new BadRequestException(error);

        var target = await _db.Users.FirstOrDefaultAsync(u => u.CollabCode == normalized)
            ?? throw new NotFoundException(CodeNotFound);

        if (target.Id == userId) throw new BadRequestException(T("Esse é o seu próprio código"));

        return target;
    }
}
