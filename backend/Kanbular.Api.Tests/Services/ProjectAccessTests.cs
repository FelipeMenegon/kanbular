using Kanbular.Api.Dtos;
using Kanbular.Api.Errors;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Tests.Services;

// O que cada papel pode fazer no quadro: dono (Ana), admin (Bia), membro (Caio)
// e alguém de fora (Davi). O Caio não pode mexer na coluna "done".
public class ProjectAccessTests
{
    private record Team(int Ana, int Bia, int Caio, int Davi, int ProjectId, int TaskId, List<ColumnResponse> Columns)
    {
        public int Column(string key) => Columns.Single(c => c.Key == key).Id;
    }

    private static async Task<Team> SeedAsync(TestDatabase database)
    {
        var ana = await database.AddUserAsync("ana@kanbular.dev");
        var bia = await database.AddUserAsync("bia@kanbular.dev");
        var caio = await database.AddUserAsync("caio@kanbular.dev");
        var davi = await database.AddUserAsync("davi@kanbular.dev");

        var project = await database.Projects().CreateAsync(ana, new("Site", "blue", "solid"));
        await database.AddMemberAsync(project.Id, bia, admin: true);
        await database.AddMemberAsync(project.Id, caio);

        var done = project.Columns.Single(c => c.Key == "done").Id;
        await database.Projects().SetMemberPermissionsAsync(ana, project.Id, caio, new(false, [done]));

        var task = (await database.Tasks().CreateAsync(ana, new(project.Id, "Tarefa", "", "low"))).Tasks[0];
        return new Team(ana, bia, caio, davi, project.Id, task.Id, project.Columns);
    }

    [Fact]
    public async Task Everyone_in_the_project_sees_the_board_and_nobody_else()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        foreach (var person in new[] { team.Ana, team.Bia, team.Caio })
        {
            Assert.Single((await database.Tasks().GetBoardAsync(person, team.ProjectId)).Tasks);
            Assert.Single((await database.Tasks().GetStatsAsync(person, projectId: null)).Tasks);
            Assert.Equal(1, (await database.Tasks().SearchAsync(person, "tarefa")).Total);
        }

        await Assert.ThrowsAsync<NotFoundException>(() => database.Tasks().GetBoardAsync(team.Davi, team.ProjectId));
        await Assert.ThrowsAsync<NotFoundException>(() =>
            database.Tasks().UpdateAsync(team.Davi, team.TaskId, new(Title: "Invadi")));
        await Assert.ThrowsAsync<NotFoundException>(() =>
            database.Tasks().MoveAsync(team.Davi, team.TaskId, new("todo")));
        await Assert.ThrowsAsync<NotFoundException>(() =>
            database.Tasks().CreateAsync(team.Davi, new(team.ProjectId, "Invadi", "", "low")));
    }

    [Fact]
    public async Task The_project_list_tells_each_one_what_they_can_do()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        async Task<ProjectResponse> SeenByAsync(int person) =>
            (await database.Projects().GetAllAsync(person)).Single(p => p.Id == team.ProjectId);

        var ana = await SeenByAsync(team.Ana);
        Assert.Equal(("owner", true), (ana.Role, ana.CanInvite));
        Assert.Equal(["owner", "admin", "member"], ana.People.Select(p => p.Role));
        Assert.Equal([team.Column("done")], ana.People[2].BlockedColumnIds);

        var bia = await SeenByAsync(team.Bia);
        Assert.Equal(("admin", false), (bia.Role, bia.CanInvite)); // o dono não liberou o convite

        var caio = await SeenByAsync(team.Caio);
        Assert.Equal(("member", false), (caio.Role, caio.CanInvite));
        Assert.Equal([team.Column("done")], caio.BlockedColumnIds);
        Assert.All(caio.People, p => Assert.Empty(p.BlockedColumnIds)); // não vê a permissão dos outros

        Assert.DoesNotContain(await database.Projects().GetAllAsync(team.Davi), p => p.Id == team.ProjectId);
    }

    [Fact]
    public async Task A_member_moves_and_edits_only_in_the_allowed_columns()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        await database.Tasks().MoveAsync(team.Caio, team.TaskId, new("todo"));
        await database.Tasks().UpdateAsync(team.Caio, team.TaskId, new(Title: "Do Caio"));

        // nem pra dentro da coluna bloqueada, nem de dentro pra fora
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            database.Tasks().MoveAsync(team.Caio, team.TaskId, new("done")));
        await database.Tasks().MoveAsync(team.Bia, team.TaskId, new("done"));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            database.Tasks().MoveAsync(team.Caio, team.TaskId, new("todo")));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            database.Tasks().UpdateAsync(team.Caio, team.TaskId, new(Title: "De novo")));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            database.Projects().SortColumnAsync(team.Caio, team.ProjectId, team.Column("done"), "oldest"));
    }

    [Fact]
    public async Task A_new_task_of_a_member_goes_to_the_first_column_they_can_touch()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        async Task BlockAsync(params string[] keys) => await database.Projects().SetMemberPermissionsAsync(
            team.Ana, team.ProjectId, team.Caio, new(false, keys.Select(team.Column).ToList()));

        await BlockAsync("backlog");
        var created = await database.Tasks().CreateAsync(team.Caio, new(team.ProjectId, "Nova", "", "low"));
        Assert.Equal("todo", created.Tasks[0].Status);

        await BlockAsync("backlog", "todo", "in-progress", "done");
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            database.Tasks().CreateAsync(team.Caio, new(team.ProjectId, "Outra", "", "low")));
    }

    [Fact]
    public async Task Admins_change_columns_and_members_do_not()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        var change = await database.Projects().CreateColumnAsync(team.Bia, team.ProjectId, new("Revisão", "gray"));
        Assert.Equal("Revisão", change.Columns![^1].Name);

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            database.Projects().CreateColumnAsync(team.Caio, team.ProjectId, new("Minha", "gray")));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            database.Projects().UpdateColumnAsync(team.Caio, team.ProjectId, team.Column("todo"), new("X", "gray")));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            database.Projects().DeleteColumnAsync(team.Caio, team.ProjectId, team.Column("todo"), null));
    }

    [Fact]
    public async Task Only_the_owner_changes_or_deletes_the_project()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            database.Projects().UpdateAsync(team.Bia, team.ProjectId, new("Outro", "red", "solid", false)));
        await Assert.ThrowsAsync<ForbiddenException>(() => database.Projects().DeleteAsync(team.Bia, team.ProjectId));

        var notifier = new FakeNotifier();
        await database.Projects(notifier).DeleteAsync(team.Ana, team.ProjectId);
        Assert.Equal([team.Ana, team.Bia, team.Caio], Assert.Single(notifier.Removed).UserIds.Order());
    }

    [Fact]
    public async Task Each_person_has_their_own_favorite()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        await database.Projects().SetFavoriteAsync(team.Caio, team.ProjectId, true);

        Assert.True((await database.Projects().GetAllAsync(team.Caio)).Single(p => p.Id == team.ProjectId).Favorite);
        Assert.False((await database.Projects().GetAllAsync(team.Ana)).Single(p => p.Id == team.ProjectId).Favorite);
    }

    [Fact]
    public async Task A_member_leaves_but_the_owner_does_not()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        var notifier = new FakeNotifier();

        await database.Projects(notifier).LeaveAsync(team.Caio, team.ProjectId);

        Assert.Equal([team.Caio], Assert.Single(notifier.Removed).UserIds);
        await Assert.ThrowsAsync<NotFoundException>(() => database.Tasks().GetBoardAsync(team.Caio, team.ProjectId));
        await Assert.ThrowsAsync<BadRequestException>(() => database.Projects().LeaveAsync(team.Ana, team.ProjectId));
    }

    [Fact]
    public async Task Attachments_follow_the_access_to_the_task()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        using var stream = new MemoryStream("%PDF-1.7"u8.ToArray());
        var file = new Microsoft.AspNetCore.Http.FormFile(stream, 0, stream.Length, "file", "nota.pdf");

        var saved = await database.Attachments().UploadAsync(team.Caio, team.TaskId, file);
        Assert.Equal(8, (await database.Attachments().GetFileAsync(team.Ana, saved.Id)).Data.Length);
        await Assert.ThrowsAsync<NotFoundException>(() => database.Attachments().GetFileAsync(team.Davi, saved.Id));

        // na coluna bloqueada o Caio continua vendo, mas não apaga
        await database.Tasks().MoveAsync(team.Ana, team.TaskId, new("done"));
        await database.Attachments().GetFileAsync(team.Caio, saved.Id);
        await Assert.ThrowsAsync<ForbiddenException>(() => database.Attachments().DeleteAsync(team.Caio, saved.Id));

        // saiu do projeto: não vê nem o anexo que ele mesmo mandou
        await database.Projects().LeaveAsync(team.Caio, team.ProjectId);
        await Assert.ThrowsAsync<NotFoundException>(() => database.Attachments().GetFileAsync(team.Caio, saved.Id));
    }

    // ---------- sino ----------

    [Fact]
    public async Task What_someone_does_shows_up_for_the_others_only()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        var notifier = new FakeNotifier();

        await database.Tasks(notifier).MoveAsync(team.Bia, team.TaskId, new("todo"));

        var (receivers, sent) = Assert.Single(notifier.Activities);
        Assert.Equal([team.Ana, team.Caio], receivers.Order());
        Assert.Equal(("moved", "Backlog", "A Fazer"), (sent.Type, sent.From, sent.To));

        Assert.Contains(await database.Activities().ListAsync(team.Caio), a => a.Id == sent.Id && !a.Read);
        Assert.DoesNotContain(await database.Activities().ListAsync(team.Bia), a => a.Id == sent.Id);
        Assert.Empty(await database.Activities().ListAsync(team.Davi));

        // ler é de cada um, e quem é de fora não marca nada
        await database.Activities().MarkReadAsync(team.Caio, [sent.Id]);
        await database.Activities().MarkReadAsync(team.Caio, [sent.Id]);
        await database.Activities().MarkReadAsync(team.Davi, [sent.Id]);
        Assert.True((await database.Activities().ListAsync(team.Caio)).Single(a => a.Id == sent.Id).Read);
        Assert.False((await database.Activities().ListAsync(team.Ana)).Single(a => a.Id == sent.Id).Read);
    }

    [Fact]
    public async Task Editing_again_soon_after_reuses_the_notification_as_unread()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        await database.Tasks().UpdateAsync(team.Bia, team.TaskId, new(Title: "Um"));
        var first = (await database.Activities().ListAsync(team.Ana)).Single(a => a.Type == "edited");
        await database.Activities().MarkReadAsync(team.Ana, [first.Id]);
        await database.Tasks().UpdateAsync(team.Bia, team.TaskId, new(Title: "Dois"));

        var again = (await database.Activities().ListAsync(team.Ana)).Single(a => a.Type == "edited");
        Assert.Equal((first.Id, "Dois", false), (again.Id, again.Task.Title, again.Read));
    }

    [Fact]
    public async Task A_project_with_nobody_else_records_no_notifications()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();
        var project = await database.Projects().CreateAsync(ana, new("Só meu", "blue", "solid"));
        await database.Tasks().CreateAsync(ana, new(project.Id, "A", "", "low"));

        using var db = database.CreateContext();
        Assert.Empty(await db.Activities.ToListAsync());
    }
}
