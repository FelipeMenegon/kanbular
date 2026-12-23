using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Realtime;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Os comentários das tarefas. Quem vê a tarefa lê; quem pode mexer na coluna
// escreve; cada um apaga os seus, e o dono e os admins apagam qualquer um.
public class CommentService
{
    private static string TaskNotFound => T("Task não encontrada.");

    private static CommentAuthor DeletedAuthor =>
        new(null, T("Conta excluída"), new AvatarResponse("?", AvatarRules.DefaultColor, null));

    private readonly AppDbContext _db;
    private readonly IBoardNotifier _notifier;
    private readonly ActivityService _activities;

    public CommentService(AppDbContext db, IBoardNotifier notifier, ActivityService activities)
    {
        _db = db;
        _notifier = notifier;
        _activities = activities;
    }

    // do mais antigo pro mais novo, como uma conversa
    public async Task<List<TaskCommentResponse>> ListAsync(int userId, int taskId)
    {
        if (!await _db.VisibleTasks(userId).AnyAsync(t => t.Id == taskId)) throw new NotFoundException(TaskNotFound);

        var comments = await _db.TaskComments.AsNoTracking()
            .Where(c => c.TaskId == taskId)
            .OrderBy(c => c.Id)
            .ToListAsync();

        var ids = comments.Select(c => c.AuthorId).OfType<int>().Distinct().ToList();
        var people = await _db.Users.Where(u => ids.Contains(u.Id)).ToPublicPeopleAsync();

        return comments.Select(c => new TaskCommentResponse(
            c.Id,
            c.Text,
            c.CreatedAt,
            c.AuthorId is { } id && people.TryGetValue(id, out var person)
                ? new CommentAuthor(id, person.Name, person.Avatar)
                : DeletedAuthor)).ToList();
    }

    public async Task AddAsync(int userId, int taskId, string text)
    {
        if (TaskRules.ValidateComment(text) is { } error) throw new BadRequestException(error);

        var (task, access) = await FindTaskAsync(userId, taskId);
        access.EnsureCanEdit(task.Status);
        if (await _db.TaskComments.CountAsync(c => c.TaskId == taskId) >= TaskRules.MaxComments)
            throw new BadRequestException(T($"Uma tarefa pode ter até {TaskRules.MaxComments} comentários."));

        _db.TaskComments.Add(new TaskComment { TaskId = taskId, AuthorId = userId, Text = text.Trim() });
        var activity = await _activities.RecordAsync(access, ActivityTypes.Commented, task);
        await _db.SaveChangesAsync();

        _notifier.CommentsChanged(access.ProjectId, taskId);
        await _activities.PublishAsync(access, activity);
    }

    public async Task DeleteAsync(int userId, int taskId, int commentId)
    {
        var (_, access) = await FindTaskAsync(userId, taskId);

        var deleted = await _db.TaskComments
            .Where(c => c.Id == commentId && c.TaskId == taskId && (access.IsAdmin || c.AuthorId == userId))
            .ExecuteDeleteAsync();
        if (deleted == 0) throw new NotFoundException(T("Comentário não encontrado."));

        _notifier.CommentsChanged(access.ProjectId, taskId);
    }

    private async Task<(TaskItem Task, ProjectAccess Access)> FindTaskAsync(int userId, int taskId)
    {
        var task = await _db.Tasks.AsNoTracking().FirstOrDefaultAsync(t => t.Id == taskId)
            ?? throw new NotFoundException(TaskNotFound);
        return (task, await _db.GetAccessAsync(userId, task.ProjectId, TaskNotFound));
    }
}
