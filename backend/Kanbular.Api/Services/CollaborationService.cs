using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Colaboradores: o código de cada um, os pedidos (enviar, aceitar, recusar)
// e a lista de quem colabora com quem.
public class CollaborationService
{
    private const string CodeNotFound = "Nenhum usuário com esse código";

    private readonly AppDbContext _db;
    private readonly ILogger<CollaborationService> _logger;

    public CollaborationService(AppDbContext db, ILogger<CollaborationService> logger)
    {
        _db = db;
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
        return new CollabInviteResponse(CollabRules.PublicName(target.Name, target.DisplayName));
    }

    public async Task<SendCollabResponse> SendRequestAsync(int userId, string code)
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
                throw new ConflictException($"Você e {name} já são colaboradores");

            if (existing.RequesterId == userId)
                throw new ConflictException($"Você já enviou uma solicitação para {name}");

            // a outra pessoa já tinha pedido: os dois querem, então aceita
            existing.AcceptedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();

            _logger.LogInformation("Usuários {UserId} e {OtherId} viraram colaboradores (pedido mútuo)", userId, target.Id);
            return new SendCollabResponse(name, Accepted: true);
        }

        _db.Collaborations.Add(new Collaboration { RequesterId = userId, AddresseeId = target.Id });
        await _db.SaveChangesAsync();

        _logger.LogInformation("Usuário {UserId} pediu colaboração ao usuário {OtherId}", userId, target.Id);
        return new SendCollabResponse(name, Accepted: false);
    }

    // só quem recebeu o pedido pode aceitar
    public async Task AcceptAsync(int userId, int requestId)
    {
        var request = await _db.Collaborations.FirstOrDefaultAsync(c =>
            c.Id == requestId && c.AddresseeId == userId && c.AcceptedAt == null)
            ?? throw new NotFoundException("Solicitação não encontrada");

        request.AcceptedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        _logger.LogInformation("Usuário {UserId} aceitou a solicitação {RequestId}", userId, requestId);
    }

    // Apaga o pedido ou a colaboração. Serve pros três casos: quem recebeu
    // recusa, quem enviou cancela, ou qualquer um dos dois desfaz a colaboração.
    public async Task RemoveAsync(int userId, int requestId)
    {
        var request = await _db.Collaborations.FirstOrDefaultAsync(c =>
            c.Id == requestId && (c.RequesterId == userId || c.AddresseeId == userId))
            ?? throw new NotFoundException("Solicitação não encontrada");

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

        await _db.SaveChangesAsync();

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

        // os nomes dos colaboradores e dos donos dos projetos (que podem ser outras pessoas).
        // Select: busca só as colunas que a lista usa (nunca o hash da senha)
        var peopleIds = otherIds.Concat(myProjects.Select(p => p.OwnerId)).Distinct().ToList();
        var names = await _db.Users
            .Where(u => peopleIds.Contains(u.Id))
            .Select(u => new { u.Id, u.Name, u.DisplayName })
            .ToDictionaryAsync(u => u.Id, u => CollabRules.PublicName(u.Name, u.DisplayName));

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
                    Owner: names[p.OwnerId],
                    MemberSince: member?.AddedAt,
                    IsAdmin: mine && member is { IsAdmin: true },
                    BlockedColumnIds: mine && member is not null ? member.BlockedColumnIds : []);
            })
            .ToList();

        CollabPersonResponse ToPerson(Collaboration c)
        {
            var otherId = c.RequesterId == userId ? c.AddresseeId : c.RequesterId;
            var projects = c.AcceptedAt is null ? [] : SharedWith(otherId);
            return new CollabPersonResponse(c.Id, otherId, names[otherId], c.AcceptedAt ?? c.CreatedAt, projects);
        }

        return new CollabOverviewResponse(
            Collaborators: links.Where(c => c.AcceptedAt is not null).Select(ToPerson).ToList(),
            Received: links.Where(c => c.AcceptedAt is null && c.AddresseeId == userId).Select(ToPerson).ToList(),
            Sent: links.Where(c => c.AcceptedAt is null && c.RequesterId == userId).Select(ToPerson).ToList());
    }

    // ---------- ajudantes ----------

    private async Task<User> FindUserAsync(int userId) =>
        await _db.Users.FindAsync(userId) ?? throw new UnauthorizedException("A conta não existe mais.");

    // o dono do código (que não pode ser a própria pessoa)
    private async Task<User> FindByCodeAsync(int userId, string? code)
    {
        var normalized = CollabRules.NormalizeCode(code);
        if (CollabRules.ValidateCode(normalized) is { } error) throw new BadRequestException(error);

        var target = await _db.Users.FirstOrDefaultAsync(u => u.CollabCode == normalized)
            ?? throw new NotFoundException(CodeNotFound);

        if (target.Id == userId) throw new BadRequestException("Esse é o seu próprio código");

        return target;
    }
}
