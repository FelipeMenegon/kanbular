using Kanbular.Api.Auth;
using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Errors;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Kanbular.Api.Realtime;

// A conexão ao vivo (SignalR): o navegador abre uma e a deixa aberta, e por ela
// o servidor avisa na hora o que os outros fizeram. É só um canal de avisos: as
// mudanças continuam indo pelas rotas normais da API (TasksController etc.).
//
// Quem chama os métodos daqui é o front (realtime.service.ts).
// [Authorize]: usa o mesmo cookie de sessão das outras rotas.
[Authorize]
public class BoardHub : Hub
{
    private readonly AppDbContext _db;
    private readonly PresenceTracker _presence;
    private readonly IBoardNotifier _notifier;

    public BoardHub(AppDbContext db, PresenceTracker presence, IBoardNotifier notifier)
    {
        _db = db;
        _presence = presence;
        _notifier = notifier;
    }

    private int UserId => Context.User!.GetUserId();

    public override Task OnConnectedAsync()
    {
        if (!_presence.Connect(Context.ConnectionId, UserId, Context.User!.GetSessionId(), Context.Abort))
            Context.Abort();
        return base.OnConnectedAsync();
    }

    // fechou a aba, caiu a internet...: some dos rostinhos e solta a task que segurava
    public override Task OnDisconnectedAsync(Exception? exception)
    {
        if (_presence.Disconnect(Context.ConnectionId) is { } projectId) _notifier.PresenceChanged(projectId);
        return base.OnDisconnectedAsync(exception);
    }

    // abriu o quadro: passa a receber as mudanças dele
    public async Task<BoardJoined> JoinBoard(int projectId)
    {
        await LeaveBoard();

        // A ordem importa. Se alguém remover esta pessoa bem agora, ou a consulta
        // já não acha o acesso, ou o Evict já acha a conexão aqui registrada e o
        // IsOn lá embaixo percebe. Não sobra brecha pra ela continuar ouvindo.
        _presence.Join(Context.ConnectionId, projectId);
        try
        {
            await _db.GetAccessAsync(UserId, projectId);
        }
        catch (AppException error)
        {
            _presence.Leave(Context.ConnectionId);
            throw new HubException(error.Message);
        }

        var group = BoardNotifier.GroupOf(projectId);
        await Groups.AddToGroupAsync(Context.ConnectionId, group);
        if (!_presence.IsOn(Context.ConnectionId, projectId))
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, group);
            throw new HubException(T("Projeto não encontrado."));
        }

        // a versão é lida já dentro do grupo: nada se perde entre uma coisa e outra
        var access = await _db.GetAccessAsync(UserId, projectId);
        _notifier.PresenceChanged(projectId);
        return new BoardJoined(access.Version, _presence.PeopleOn(projectId));
    }

    public async Task LeaveBoard()
    {
        if (_presence.Leave(Context.ConnectionId) is not { } projectId) return;

        await Groups.RemoveFromGroupAsync(Context.ConnectionId, BoardNotifier.GroupOf(projectId));
        _notifier.PresenceChanged(projectId);
    }

    // "estou arrastando a 12", "abri a 12" ou "soltei" (null). Só no começo e no
    // fim, nunca a cada movimento do mouse.
    public void SetActivity(int? taskId, string? kind)
    {
        var valid = taskId is not null && kind is (PresenceTracker.Dragging or PresenceTracker.Opened);

        if (_presence.SetActivity(Context.ConnectionId, valid ? taskId : null, valid ? kind : null) is { } projectId)
            _notifier.PresenceChanged(projectId);
    }
}
