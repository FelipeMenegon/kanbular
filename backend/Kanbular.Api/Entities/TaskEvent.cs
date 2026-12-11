namespace Kanbular.Api.Entities;

// Histórico das colunas por onde a task passou: um registro quando ela é criada
// e outro a cada vez que muda de coluna. É daqui que saem as estatísticas
// (quando entrou, quando foi concluída, quanto tempo ficou em cada coluna).
public class TaskEvent
{
    public int Id { get; set; }
    public int TaskId { get; set; }
    public int ProjectId { get; set; }

    // null = a task foi criada nesse momento
    public string? FromStatus { get; set; }
    public string ToStatus { get; set; } = "backlog";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public static TaskEvent Created(TaskItem task) => new()
    {
        TaskId = task.Id,
        ProjectId = task.ProjectId,
        ToStatus = task.Status,
        CreatedAt = task.CreatedAt,
    };

    public static TaskEvent Moved(TaskItem task, string fromStatus) => new()
    {
        TaskId = task.Id,
        ProjectId = task.ProjectId,
        FromStatus = fromStatus,
        ToStatus = task.Status,
    };
}
