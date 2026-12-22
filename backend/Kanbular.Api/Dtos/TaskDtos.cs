using Kanbular.Api.Entities;

namespace Kanbular.Api.Dtos;

// ---------- o que chega (requests) ----------

public record CreateTaskRequest(int ProjectId, string Title, string Description, string Priority);

// Só os campos que mudaram (null = não mexe nele). Assim, se uma pessoa muda o
// título e outra a descrição ao mesmo tempo, ficam as duas mudanças.
public record UpdateTaskRequest(string? Title = null, string? Description = null, string? Priority = null);

// Pra onde a task vai: a coluna e as vizinhas dela lá (null = não tem). Mandar
// as vizinhas, e não a posição, funciona mesmo se outra pessoa mexeu na coluna
// no meio do arraste.
//   BeforeId  a task que fica logo abaixo dela
//   AfterId   a que fica logo acima (usada se a de baixo não estiver mais lá)
//   Append    true = só troca de coluna, sem lugar escolhido: vai pro fim e não
//             muda a ordenação da coluna
public record MoveTaskRequest(string Status, int? BeforeId = null, int? AfterId = null, bool Append = false);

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
