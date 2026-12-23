using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Realtime;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Sessões conectadas: cada login vira uma linha na tabela UserSessions, e o
// id dessa linha vai no crachá do cookie (claim "sid", ver UserClaims).
// A cada requisição o cookie é conferido com a tabela (ValidateAsync): apagar
// a linha encerra aquela sessão, mesmo que o cookie ainda esteja no navegador.
public class SessionService
{
    // de quanto em quanto tempo atualiza o "visto por último". Gravar a cada
    // requisição pesaria no banco à toa: a tela só mostra "há 5 min", "há 2 h"...
    private static readonly TimeSpan LastSeenStep = TimeSpan.FromMinutes(5);

    // Quanto uma sessão dura sem uso. É o mesmo tempo do cookie (Program.cs): passou
    // disso, o navegador já não consegue entrar com ela.
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(7);

    private const int UserAgentMaxLength = 300;

    private readonly AppDbContext _db;
    private readonly PresenceTracker _presence;

    public SessionService(AppDbContext db, PresenceTracker presence)
    {
        _db = db;
        _presence = presence;
    }

    // chamado no login, no cadastro e no Google: devolve o id da sessão nova
    public async Task<Guid> CreateAsync(int userId, string? userAgent)
    {
        var session = new UserSession
        {
            UserId = userId,
            UserAgent = TextRules.Cut(userAgent ?? "", UserAgentMaxLength),
        };

        _db.Sessions.Add(session);
        await _db.SaveChangesAsync();

        return session.Id;
    }

    // a sessão do cookie ainda existe? (false = foi encerrada, a conta sumiu ou
    // está bloqueada)
    public async Task<bool> ValidateAsync(int userId, Guid sessionId)
    {
        var session = await _db.Sessions.FirstOrDefaultAsync(s => s.Id == sessionId && s.UserId == userId
            && !_db.Users.Any(u => u.Id == userId && u.BlockedAt != null));
        var now = DateTime.UtcNow;
        if (session is null || now - session.LastSeenAt > Lifetime) return false;

        if (now - session.LastSeenAt > LastSeenStep)
        {
            session.LastSeenAt = now;
            await _db.SaveChangesAsync();
        }

        return true;
    }

    // a mais usada primeiro; "Current" marca a deste navegador
    public async Task<List<SessionResponse>> ListAsync(int userId, Guid currentSessionId)
    {
        // as vencidas saem do banco na limpeza diária (ActivityCleanup); até lá, não aparecem
        var limit = DateTime.UtcNow - Lifetime;
        var sessions = await _db.Sessions
            .Where(s => s.UserId == userId && s.LastSeenAt >= limit)
            .ToListAsync();

        return sessions
            .OrderByDescending(s => s.Id == currentSessionId)
            .ThenByDescending(s => s.LastSeenAt)
            .Select(s => SessionResponse.From(s, currentSessionId))
            .ToList();
    }

    // encerrar uma sessão de outro lugar. A própria sai pelo "Sair" (logout).
    public async Task EndAsync(int userId, Guid sessionId, Guid currentSessionId)
    {
        if (sessionId == currentSessionId)
            throw new BadRequestException(T("Pra encerrar esta sessão, use Sair"));

        var session = await _db.Sessions.FirstOrDefaultAsync(s => s.Id == sessionId && s.UserId == userId)
            ?? throw new NotFoundException(T("Sessão não encontrada"));

        _db.Sessions.Remove(session);
        await _db.SaveChangesAsync();

        // derruba também a conexão ao vivo, que não passa pelo ValidateAsync
        _presence.AbortSession(sessionId);
    }

    // "sair de todos os outros lugares" (e depois de trocar a senha)
    public async Task<int> EndOthersAsync(int userId, Guid currentSessionId)
    {
        var ended = await _db.Sessions
            .Where(s => s.UserId == userId && s.Id != currentSessionId)
            .ExecuteDeleteAsync();

        _presence.AbortUser(userId, exceptSessionId: currentSessionId);
        return ended;
    }

    // tira a pessoa de todos os lugares (painel de administração)
    public async Task EndAllAsync(int userId)
    {
        await _db.Sessions.Where(s => s.UserId == userId).ExecuteDeleteAsync();
        _presence.AbortUser(userId);
    }

    // logout: apaga a linha desta sessão (se ainda existir)
    public async Task EndCurrentAsync(Guid sessionId)
    {
        await _db.Sessions.Where(s => s.Id == sessionId).ExecuteDeleteAsync();
        _presence.AbortSession(sessionId);
    }
}
