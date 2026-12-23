using Kanbular.Api.Dtos;
using Microsoft.AspNetCore.SignalR;

namespace Kanbular.Api.Realtime;

// Os avisos ao vivo. Os services chamam sempre DEPOIS do commit: ninguém é
// avisado de uma mudança que acabou não acontecendo.
//
// É uma interface pra os testes dos services poderem usar um de mentira.
public interface IBoardNotifier
{
    // pra quem está com o quadro aberto
    void BoardChanged(BoardEvent change);
    void AttachmentsChanged(int projectId, int taskId);
    void CommentsChanged(int projectId, int taskId);
    void PresenceChanged(int projectId);

    // pra pessoa, em qualquer tela
    void ProjectsChanged(IEnumerable<int> userIds);
    void InvitesChanged(int userId);
    void CollaboratorsChanged(params int[] userIds);
    void ActivityAdded(IEnumerable<int> userIds, ActivityResponse activity);

    // a pessoa perdeu o acesso: para de receber o quadro e a tela dela fecha o projeto
    void RemovedFromProject(int projectId, IReadOnlyCollection<int> userIds);
}

public class BoardNotifier : IBoardNotifier
{
    private readonly IHubContext<BoardHub> _hub;
    private readonly PresenceTracker _presence;
    private readonly ILogger<BoardNotifier> _logger;

    public BoardNotifier(IHubContext<BoardHub> hub, PresenceTracker presence, ILogger<BoardNotifier> logger)
    {
        _hub = hub;
        _presence = presence;
        _logger = logger;
    }

    public static string GroupOf(int projectId) => $"board:{projectId}";

    public void BoardChanged(BoardEvent change) =>
        Send(_hub.Clients.Group(GroupOf(change.ProjectId)).SendAsync("BoardChanged", change));

    public void AttachmentsChanged(int projectId, int taskId) =>
        Send(_hub.Clients.Group(GroupOf(projectId)).SendAsync("AttachmentsChanged", taskId));

    public void CommentsChanged(int projectId, int taskId) =>
        Send(_hub.Clients.Group(GroupOf(projectId)).SendAsync("CommentsChanged", taskId));

    public void PresenceChanged(int projectId) =>
        Send(_hub.Clients.Group(GroupOf(projectId))
            .SendAsync("PresenceChanged", new BoardPresence(projectId, _presence.PeopleOn(projectId))));

    public void ProjectsChanged(IEnumerable<int> userIds) => Send(ToUsers(userIds).SendAsync("ProjectsChanged"));

    public void InvitesChanged(int userId) => Send(ToUsers([userId]).SendAsync("InvitesChanged"));

    public void CollaboratorsChanged(params int[] userIds) =>
        Send(ToUsers(userIds).SendAsync("CollaboratorsChanged"));

    public void ActivityAdded(IEnumerable<int> userIds, ActivityResponse activity) =>
        Send(ToUsers(userIds).SendAsync("ActivityAdded", activity));

    public void RemovedFromProject(int projectId, IReadOnlyCollection<int> userIds)
    {
        foreach (var connectionId in _presence.Evict(projectId, userIds))
            Send(_hub.Groups.RemoveFromGroupAsync(connectionId, GroupOf(projectId)));

        Send(ToUsers(userIds).SendAsync("ProjectRemoved", projectId));
        PresenceChanged(projectId);
    }

    private IClientProxy ToUsers(IEnumerable<int> userIds) =>
        _hub.Clients.Users(userIds.Select(id => id.ToString()).ToList());

    // Não espera a entrega (por isso não é "await"): alguém com a internet lenta
    // não pode atrasar a resposta de quem mexeu. A ordem se mantém, porque cada
    // mensagem entra na fila da conexão na hora da chamada. Se falhar, vai só
    // pro log: a mudança já está salva e o front percebe o buraco na versão.
    private async void Send(Task sending)
    {
        try
        {
            await sending;
        }
        catch (Exception error)
        {
            _logger.LogWarning(error, "Um aviso ao vivo não foi entregue");
        }
    }
}
