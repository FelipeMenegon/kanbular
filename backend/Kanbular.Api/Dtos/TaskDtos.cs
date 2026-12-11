using Kanbular.Api.Entities;

namespace Kanbular.Api.Dtos;

// ---------- o que chega (requests) ----------

public record CreateTaskRequest(int ProjectId, string Title, string Description, string Priority);
public record UpdateTaskRequest(string Title, string Description, string Priority);
public record MoveTaskRequest(string Status, int Position);
public record ReorderColumnRequest(string Status, List<int> TaskIds);

// ---------- o que sai (responses) ----------

public record TaskResponse(
    int Id,
    int ProjectId,
    string Title,
    string Description,
    string Priority,
    string Status,
    int Position,
    DateTime CreatedAt)
{
    public static TaskResponse From(TaskItem task) => new(
        task.Id,
        task.ProjectId,
        task.Title,
        task.Description,
        task.Priority,
        task.Status,
        task.Position,
        task.CreatedAt);
}

// um registro do histórico de colunas (usado pelas estatísticas)
public record TaskEventResponse(int Id, int TaskId, int ProjectId, string? FromStatus, string ToStatus, DateTime CreatedAt)
{
    public static TaskEventResponse From(TaskEvent e) =>
        new(e.Id, e.TaskId, e.ProjectId, e.FromStatus, e.ToStatus, e.CreatedAt);
}
