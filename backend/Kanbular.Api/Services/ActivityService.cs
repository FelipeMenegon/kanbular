using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Realtime;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// As notificações do sino: o que os outros fizeram nos projetos compartilhados.
public class ActivityService
{
    private readonly AppDbContext _db;
    private readonly IBoardNotifier _notifier;

    public ActivityService(AppDbContext db, IBoardNotifier notifier)
    {
        _db = db;
        _notifier = notifier;
    }

    // ---------- registrar ----------
    //
    // Em dois passos, por causa da transação: o Record entra junto com a mudança
    // (ou salvam os dois, ou nenhum) e o Publish avisa depois do commit.

    // null = não vira notificação: ninguém mais participa do projeto
    public async Task<ProjectActivity?> RecordAsync(
        ProjectAccess access,
        string type,
        TaskItem task,
        string? fromColumn = null,
        string? toColumn = null,
        string? priority = null)
    {
        if (!access.IsShared) return null;

        if (type is ActivityTypes.Edited or ActivityTypes.Attached)
        {
            var since = DateTime.UtcNow - ActivityRules.MergeWindow;
            var recent = await _db.Activities
                .Where(a => a.ProjectId == access.ProjectId && a.CreatedAt > since
                    && a.TaskId == task.Id && a.ActorId == access.UserId && a.Type == type)
                .OrderByDescending(a => a.Id)
                .FirstOrDefaultAsync();

            if (recent is not null)
            {
                // a mesma notificação volta pro topo, como não lida
                recent.CreatedAt = DateTime.UtcNow;
                recent.TaskTitle = task.Title;
                await _db.ActivityReads.Where(r => r.ActivityId == recent.Id).ExecuteDeleteAsync();
                return recent;
            }
        }

        var activity = new ProjectActivity
        {
            ProjectId = access.ProjectId,
            ActorId = access.UserId,
            Type = type,
            TaskId = task.Id,
            TaskTitle = task.Title,
            FromColumn = fromColumn,
            ToColumn = toColumn,
            Priority = priority,
        };
        _db.Activities.Add(activity);
        return activity;
    }

    public async Task PublishAsync(ProjectAccess access, params ProjectActivity?[] activities)
    {
        var ids = activities.Where(a => a is not null).Select(a => a!.Id).ToList();
        if (ids.Count == 0) return;

        // quem recebe nunca é quem fez, e ainda não leu: por isso readerId 0
        foreach (var response in await Query(_db.Activities.Where(a => ids.Contains(a.Id)), readerId: 0).ToListAsync())
            _notifier.ActivityAdded(access.OtherPeople, ToResponse(response));
    }

    // ---------- ler ----------

    // as mais novas, só do que os outros fizeram e só depois que a pessoa entrou
    public async Task<List<ActivityResponse>> ListAsync(int userId)
    {
        var rows = await Query(VisibleTo(userId), userId)
            .OrderByDescending(a => a.CreatedAt)
            .ThenByDescending(a => a.Id)
            .Take(ActivityRules.ListLimit)
            .ToListAsync();

        return rows.Select(ToResponse).ToList();
    }

    public async Task MarkReadAsync(int userId, List<int> ids)
    {
        // só as que a pessoa vê e ainda não leu
        var unread = await VisibleTo(userId)
            .Where(a => ids.Contains(a.Id) && !_db.ActivityReads.Any(r => r.ActivityId == a.Id && r.UserId == userId))
            .Select(a => a.Id)
            .ToListAsync();

        _db.ActivityReads.AddRange(unread.Select(id => new ActivityRead { ActivityId = id, UserId = userId }));

        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // duas abas marcaram ao mesmo tempo: a outra já gravou
            _db.ChangeTracker.Clear();
        }
    }

    // ---------- ajudantes ----------

    private IQueryable<ProjectActivity> VisibleTo(int userId) =>
        _db.Activities.Where(a => a.ActorId != userId
            && (_db.Projects.Any(p => p.Id == a.ProjectId && p.OwnerId == userId)
                || _db.ProjectMembers.Any(m =>
                    m.ProjectId == a.ProjectId && m.UserId == userId && m.AddedAt <= a.CreatedAt)));

    // uma linha com tudo que o sino mostra, numa consulta só
    private class Row
    {
        public int Id { get; init; }
        public string Type { get; init; } = "";
        public int ActorId { get; init; }
        public string ActorName { get; init; } = "";
        public string ActorDisplayName { get; init; } = "";
        public string ActorColor { get; init; } = "";
        public Guid? ActorPhotoId { get; init; }
        public int ProjectId { get; init; }
        public string ProjectName { get; init; } = "";
        public string ProjectColor { get; init; } = "";
        public int TaskId { get; init; }
        public string TaskTitle { get; init; } = "";
        public string? FromColumn { get; init; }
        public string? ToColumn { get; init; }
        public string? Priority { get; init; }
        public DateTime CreatedAt { get; init; }
        public bool Read { get; init; }
    }

    private IQueryable<Row> Query(IQueryable<ProjectActivity> activities, int readerId) =>
        from a in activities
        join u in _db.Users on a.ActorId equals u.Id
        join p in _db.Projects on a.ProjectId equals p.Id
        select new Row
        {
            Id = a.Id,
            Type = a.Type,
            ActorId = u.Id,
            ActorName = u.Name,
            ActorDisplayName = u.DisplayName,
            ActorColor = u.AvatarColor,
            ActorPhotoId = u.PhotoId,
            ProjectId = p.Id,
            ProjectName = p.Name,
            ProjectColor = p.Color,
            TaskId = a.TaskId,
            TaskTitle = a.TaskTitle,
            FromColumn = a.FromColumn,
            ToColumn = a.ToColumn,
            Priority = a.Priority,
            CreatedAt = a.CreatedAt,
            Read = _db.ActivityReads.Any(r => r.ActivityId == a.Id && r.UserId == readerId),
        };

    private static ActivityResponse ToResponse(Row row) => new(
        row.Id,
        row.Type,
        new ActivityActor(
            row.ActorId,
            CollabRules.PublicName(row.ActorName, row.ActorDisplayName),
            AvatarResponse.From(row.ActorName, row.ActorColor, row.ActorPhotoId)),
        new ActivityProject(row.ProjectId, row.ProjectName, row.ProjectColor),
        new ActivityTask(row.TaskId, row.TaskTitle),
        row.FromColumn,
        row.ToColumn,
        row.Priority,
        row.CreatedAt,
        row.Read);
}
