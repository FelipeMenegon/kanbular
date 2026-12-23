using System.Linq.Expressions;
using Kanbular.Api.Entities;

namespace Kanbular.Api.Dtos;

// ---------- o que chega (requests) ----------

public record CreateTaskRequest(
    int ProjectId,
    string Title,
    string Description,
    string Priority,
    int? AssigneeId = null);

// Só os campos que mudaram (null = não mexe nele). Assim, se uma pessoa muda o
// título e outra a descrição ao mesmo tempo, ficam as duas mudanças.
//   AssigneeId  Users.Id de alguém do projeto; 0 deixa sem responsável
public record UpdateTaskRequest(
    string? Title = null,
    string? Description = null,
    string? Priority = null,
    int? AssigneeId = null,
    List<string>? Labels = null,
    List<ChecklistItem>? Checklist = null);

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
    DateTime CreatedAt,
    int? AssigneeId,
    List<string> Labels,
    List<ChecklistItem> Checklist)
{
    // pra usar num Select: do banco só sai o que vai na resposta (sem o SearchText)
    public static readonly Expression<Func<TaskItem, TaskResponse>> Projection = task => new TaskResponse(
        task.Id,
        task.ProjectId,
        task.Title,
        task.Description,
        task.Priority,
        task.Status,
        task.Position,
        task.CreatedAt,
        task.AssigneeId,
        task.Labels,
        task.Checklist);

    private static readonly Func<TaskItem, TaskResponse> Compiled = Projection.Compile();

    public static TaskResponse From(TaskItem task) => Compiled(task);
}

// GET /api/tasks/search?q=: as primeiras, e quantas bateram ao todo
public record TaskSearchResponse(int Total, List<TaskResponse> Tasks);

// GET /api/tasks/stats: só o que os gráficos usam (sem a descrição, que é o que pesa)
public record StatsResponse(List<StatsTask> Tasks, List<TaskEventResponse> Events);
public record StatsTask(int Id, int ProjectId, string Title, string Priority, string Status, DateTime CreatedAt);

// um registro do histórico de colunas
public record TaskEventResponse(int Id, int TaskId, int ProjectId, string? FromStatus, string ToStatus, DateTime CreatedAt);

// ---------- comentários ----------

// POST /api/tasks/5/comments  { "text": "Feito!" }
public record AddTaskCommentRequest(string Text);

public record TaskCommentResponse(int Id, string Text, DateTime CreatedAt, CommentAuthor Author);

// UserId null = a pessoa excluiu a conta
public record CommentAuthor(int? UserId, string Name, AvatarResponse Avatar);
