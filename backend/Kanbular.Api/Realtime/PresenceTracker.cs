using Kanbular.Api.Dtos;

namespace Kanbular.Api.Realtime;

// Quem está conectado agora, em qual quadro e fazendo o quê. Fica só na memória
// (AddSingleton: um objeto pro servidor inteiro): se a API reiniciar, todo mundo
// reconecta e a lista se refaz sozinha.
//
// Cada aba do navegador é uma conexão; a mesma pessoa pode ter várias.
// O lock é curto: só mexe em dicionários, nunca espera banco nem rede.
public class PresenceTracker
{
    public const string Dragging = "drag";
    public const string Opened = "open";

    private class Connection
    {
        public required int UserId { get; init; }
        public required Guid? SessionId { get; init; }
        public required Action Abort { get; init; }
        public int? ProjectId { get; set; }
        public int? TaskId { get; set; }
        public string? Kind { get; set; }
    }

    // abas abertas ao mesmo tempo, por pessoa. Ninguém chega nisso; um script, sim
    public const int MaxConnectionsPerPerson = 30;

    private readonly Lock _lock = new();
    private readonly Dictionary<string, Connection> _connections = [];

    // conexões de cada quadro: evita percorrer todas a cada aviso
    private readonly Dictionary<int, HashSet<string>> _boards = [];

    // abort: derruba a conexão (usado quando a sessão é encerrada)
    // false = a pessoa já tem conexões demais, e esta não entrou
    public bool Connect(string connectionId, int userId, Guid? sessionId, Action abort)
    {
        lock (_lock)
        {
            if (_connections.Values.Count(c => c.UserId == userId) >= MaxConnectionsPerPerson) return false;

            _connections[connectionId] = new Connection { UserId = userId, SessionId = sessionId, Abort = abort };
            return true;
        }
    }

    // devolve o quadro em que a conexão estava, pra avisar quem ficou
    public int? Disconnect(string connectionId)
    {
        lock (_lock)
        {
            var projectId = LeaveBoard(connectionId);
            _connections.Remove(connectionId);
            return projectId;
        }
    }

    // cada conexão fica num quadro por vez; devolve o anterior
    public int? Join(string connectionId, int projectId)
    {
        lock (_lock)
        {
            if (!_connections.TryGetValue(connectionId, out var connection)) return null;

            var previous = LeaveBoard(connectionId);
            connection.ProjectId = projectId;

            if (!_boards.TryGetValue(projectId, out var board)) _boards[projectId] = board = [];
            board.Add(connectionId);

            return previous;
        }
    }

    public int? Leave(string connectionId)
    {
        lock (_lock) return LeaveBoard(connectionId);
    }

    public bool IsOn(string connectionId, int projectId)
    {
        lock (_lock) return _connections.TryGetValue(connectionId, out var c) && c.ProjectId == projectId;
    }

    // devolve o quadro da conexão, ou null se nada mudou (não precisa avisar)
    public int? SetActivity(string connectionId, int? taskId, string? kind)
    {
        lock (_lock)
        {
            if (!_connections.TryGetValue(connectionId, out var connection) || connection.ProjectId is null) return null;
            if (connection.TaskId == taskId && connection.Kind == kind) return null;

            connection.TaskId = taskId;
            connection.Kind = kind;
            return connection.ProjectId;
        }
    }

    // uma linha por pessoa: com várias abas, vale a que está fazendo mais coisa
    public List<PresentPerson> PeopleOn(int projectId)
    {
        lock (_lock)
        {
            if (!_boards.TryGetValue(projectId, out var board)) return [];

            return board
                .Select(id => _connections[id])
                .GroupBy(c => c.UserId)
                .Select(g => g.OrderBy(c => c.Kind switch { Dragging => 0, Opened => 1, _ => 2 }).First())
                .OrderBy(c => c.UserId)
                .Select(c => new PresentPerson(c.UserId, c.TaskId, c.Kind))
                .ToList();
        }
    }

    // tira as conexões destas pessoas do quadro e devolve quais eram
    // (a pessoa foi removida do projeto, ou o projeto foi excluído)
    public List<string> Evict(int projectId, IEnumerable<int> userIds)
    {
        lock (_lock)
        {
            if (!_boards.TryGetValue(projectId, out var board)) return [];

            var users = userIds.ToHashSet();
            var evicted = board.Where(id => users.Contains(_connections[id].UserId)).ToList();
            evicted.ForEach(id => LeaveBoard(id));
            return evicted;
        }
    }

    // A sessão deixou de valer: derruba as conexões dela. O cookie só é conferido
    // quando a conexão abre; sem isto, quem já estava conectado continuaria
    // recebendo o quadro depois de sair da conta.
    public void AbortSession(Guid sessionId) => Abort(c => c.SessionId == sessionId);

    // todas as sessões da pessoa, menos a que ela está usando (null = todas mesmo)
    public void AbortUser(int userId, Guid? exceptSessionId = null) =>
        Abort(c => c.UserId == userId && (exceptSessionId is null || c.SessionId != exceptSessionId));

    private void Abort(Func<Connection, bool> match)
    {
        List<Connection> targets;
        lock (_lock) targets = _connections.Values.Where(match).ToList();

        // fora do lock: derrubar chama o Disconnect, que também usa o lock
        targets.ForEach(c => c.Abort());
    }

    private int? LeaveBoard(string connectionId)
    {
        if (!_connections.TryGetValue(connectionId, out var connection) || connection.ProjectId is not { } projectId)
            return null;

        connection.ProjectId = null;
        connection.TaskId = null;
        connection.Kind = null;

        if (_boards.TryGetValue(projectId, out var board))
        {
            board.Remove(connectionId);
            if (board.Count == 0) _boards.Remove(projectId);
        }

        return projectId;
    }
}
