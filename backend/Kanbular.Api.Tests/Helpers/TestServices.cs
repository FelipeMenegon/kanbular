using Kanbular.Api.Auth;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Realtime;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kanbular.Api.Tests.Helpers;

// Monta os services pros testes, com um AppDbContext novo em cada um (como numa
// requisição de verdade). NullLogger: um logger que joga tudo fora.
public static class TestServices
{
    public static ProjectService Projects(this TestDatabase database, IBoardNotifier? notifier = null) =>
        new(database.CreateContext(), notifier ?? new FakeNotifier(), NullLogger<ProjectService>.Instance);

    public static TaskService Tasks(this TestDatabase database, IBoardNotifier? notifier = null)
    {
        var db = database.CreateContext();
        notifier ??= new FakeNotifier();
        return new TaskService(db, notifier, new ActivityService(db, notifier), NullLogger<TaskService>.Instance);
    }

    // openAi null = filtro desligado (sem chave), como em desenvolvimento
    public static TemplateService Templates(this TestDatabase database, FakeModeration? openAi = null)
    {
        var db = database.CreateContext();
        var projects = new ProjectService(db, new FakeNotifier(), NullLogger<ProjectService>.Instance);
        return new TemplateService(db, projects, ModeratorOf(openAi), NullLogger<TemplateService>.Instance);
    }

    public static ProjectInviteService Invites(this TestDatabase database, IBoardNotifier? notifier = null) =>
        new(database.CreateContext(), notifier ?? new FakeNotifier(), NullLogger<ProjectInviteService>.Instance);

    public static CollaborationService Collaboration(this TestDatabase database, IBoardNotifier? notifier = null) =>
        new(database.CreateContext(), notifier ?? new FakeNotifier(), NullLogger<CollaborationService>.Instance);

    public static ActivityService Activities(this TestDatabase database, IBoardNotifier? notifier = null) =>
        new(database.CreateContext(), notifier ?? new FakeNotifier());

    public static AttachmentService Attachments(this TestDatabase database, FakeModeration? openAi = null)
    {
        var db = database.CreateContext();
        var notifier = new FakeNotifier();
        return new AttachmentService(
            db, notifier, new ActivityService(db, notifier), ModeratorOf(openAi), NullLogger<AttachmentService>.Instance);
    }

    public static AuthService Auth(this TestDatabase database, FakeModeration? openAi = null) =>
        new(database.CreateContext(), new PasswordHasher<User>(), new FakeNotifier(), new PresenceTracker(),
            new LoginAttempts(TimeProvider.System), ModeratorOf(openAi), FakeResend.Off(), NullLogger<AuthService>.Instance);

    private static ContentModerator ModeratorOf(FakeModeration? openAi) =>
        openAi?.Moderator() ?? new FakeModeration().Moderator(key: null);

    public static CommentService Comments(this TestDatabase database, IBoardNotifier? notifier = null)
    {
        var db = database.CreateContext();
        notifier ??= new FakeNotifier();
        return new CommentService(db, notifier, new ActivityService(db, notifier));
    }

    // as tasks de um quadro, na ordem das posições
    public static async Task<List<TaskResponse>> GetAllAsync(this TaskService tasks, int userId, int projectId) =>
        (await tasks.GetBoardAsync(userId, projectId)).Tasks;

    // as duas pessoas viram colaboradoras (pedido já aceito)
    public static async Task CollaborateAsync(this TestDatabase database, int a, int b)
    {
        using var db = database.CreateContext();
        db.Collaborations.Add(new Collaboration { RequesterId = a, AddresseeId = b, AcceptedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
    }

    public static async Task AddMemberAsync(
        this TestDatabase database, int projectId, int userId, bool admin = false, bool canInvite = false)
    {
        using var db = database.CreateContext();
        db.ProjectMembers.Add(new ProjectMember
        {
            ProjectId = projectId, UserId = userId, IsAdmin = admin, CanInvite = canInvite,
        });
        await db.SaveChangesAsync();
    }
}

// Não avisa ninguém: só anota o que seria enviado, pro teste conferir.
public class FakeNotifier : IBoardNotifier
{
    public List<BoardEvent> Board { get; } = [];
    public List<(int ProjectId, List<int> UserIds)> Removed { get; } = [];
    public List<(List<int> UserIds, ActivityResponse Activity)> Activities { get; } = [];

    public void BoardChanged(BoardEvent change) => Board.Add(change);
    public void AttachmentsChanged(int projectId, int taskId) { }
    public void CommentsChanged(int projectId, int taskId) { }
    public void PresenceChanged(int projectId) { }
    public void ProjectsChanged(IEnumerable<int> userIds) { }
    public void InvitesChanged(int userId) { }
    public void CollaboratorsChanged(params int[] userIds) { }

    public void ActivityAdded(IEnumerable<int> userIds, ActivityResponse activity) =>
        Activities.Add((userIds.ToList(), activity));

    public void RemovedFromProject(int projectId, IReadOnlyCollection<int> userIds) =>
        Removed.Add((projectId, userIds.ToList()));
}
