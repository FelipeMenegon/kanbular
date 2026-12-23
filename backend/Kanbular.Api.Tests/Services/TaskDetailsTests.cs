using System.Text;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Rules;
using Kanbular.Api.Tests.Helpers;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Tests.Services;

// Responsável, etiquetas, checklist, comentários, exclusão, busca e limites
public class TaskDetailsTests
{
    // Ana é a dona, Bia é membro comum e Davi não está no projeto
    private record Team(int Ana, int Bia, int Davi, int ProjectId, int TaskId);

    private static async Task<Team> SeedAsync(TestDatabase database)
    {
        var ana = await database.AddUserAsync("ana@kanbular.dev");
        var bia = await database.AddUserAsync("bia@kanbular.dev");
        var davi = await database.AddUserAsync("davi@kanbular.dev");
        var project = await database.Projects().CreateAsync(ana, new("Casa", "teal", "solid"));
        await database.AddMemberAsync(project.Id, bia);
        var task = (await database.Tasks().CreateAsync(ana, new(project.Id, "Pintar o portão", "", "low"))).Tasks[0];
        return new Team(ana, bia, davi, project.Id, task.Id);
    }

    private static async Task<TaskResponse> TaskOfAsync(TestDatabase database, Team team) =>
        (await database.Tasks().GetAllAsync(team.Ana, team.ProjectId)).Single(t => t.Id == team.TaskId);

    // ---------- responsável, etiquetas e checklist ----------

    [Fact]
    public async Task The_details_are_saved_and_sent_with_the_task()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        await database.Tasks().UpdateAsync(team.Ana, team.TaskId, new(
            AssigneeId: team.Bia, Labels: [" Casa ", "casa", "Urgente"],
            Checklist: [new(" Comprar tinta ", true), new("Lixar", false)]));

        var saved = await TaskOfAsync(database, team);
        Assert.Equal(team.Bia, saved.AssigneeId);
        Assert.Equal(["Casa", "Urgente"], saved.Labels);
        Assert.Equal([new("Comprar tinta", true), new("Lixar", false)], saved.Checklist);
    }

    [Fact]
    public async Task Fields_that_were_not_sent_stay_and_the_empty_ones_are_cleared()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        await database.Tasks().UpdateAsync(team.Ana, team.TaskId, new(
            AssigneeId: team.Bia, Labels: ["Casa"], Checklist: [new("Lixar", false)]));

        await database.Tasks().UpdateAsync(team.Ana, team.TaskId, new(Title: "Pintar a porta"));
        var kept = await TaskOfAsync(database, team);
        Assert.Equal((team.Bia, 1, 1), (kept.AssigneeId, kept.Labels.Count, kept.Checklist.Count));

        await database.Tasks().UpdateAsync(team.Ana, team.TaskId, new(AssigneeId: 0, Labels: [], Checklist: []));
        var cleared = await TaskOfAsync(database, team);
        Assert.Null(cleared.AssigneeId);
        Assert.Empty(cleared.Labels);
        Assert.Empty(cleared.Checklist);
    }

    [Fact]
    public async Task Only_someone_in_the_project_can_be_the_assignee()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        await Assert.ThrowsAsync<BadRequestException>(() =>
            database.Tasks().UpdateAsync(team.Ana, team.TaskId, new(AssigneeId: team.Davi)));
        await Assert.ThrowsAsync<BadRequestException>(() =>
            database.Tasks().CreateAsync(team.Ana, new(team.ProjectId, "Outra", "", "low", team.Davi)));
    }

    [Fact]
    public async Task Whoever_leaves_the_project_stops_being_the_assignee()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        await database.Tasks().UpdateAsync(team.Ana, team.TaskId, new(AssigneeId: team.Bia));

        await database.Projects().LeaveAsync(team.Bia, team.ProjectId);

        Assert.Null((await TaskOfAsync(database, team)).AssigneeId);
    }

    [Fact]
    public async Task Giving_a_task_to_someone_notifies_and_taking_it_does_not()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        var notifier = new FakeNotifier();

        await database.Tasks(notifier).UpdateAsync(team.Ana, team.TaskId, new(AssigneeId: team.Bia));
        await database.Tasks(notifier).UpdateAsync(team.Ana, team.TaskId, new(AssigneeId: team.Ana));

        Assert.Equal(ActivityTypes.Assigned, Assert.Single(notifier.Activities).Activity.Type);
    }

    [Fact]
    public async Task Whoever_gets_a_new_task_is_told_it_is_theirs()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        var notifier = new FakeNotifier();

        await database.Tasks(notifier).CreateAsync(team.Ana, new(team.ProjectId, "Lixar", "", "low", team.Bia));

        Assert.Equal([ActivityTypes.Created, ActivityTypes.Assigned], notifier.Activities.Select(a => a.Activity.Type));
    }

    // o nome é cortado pra caber no aviso, e a metade de um emoji derrubaria o banco
    [Fact]
    public async Task An_emoji_at_the_end_of_a_long_name_is_not_cut_in_half()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        using (var db = database.CreateContext())
            await db.Users.Where(u => u.Id == team.Bia).ExecuteUpdateAsync(s =>
                s.SetProperty(u => u.DisplayName, new string('a', 39) + "😀" + new string('b', 10)));
        var notifier = new FakeNotifier();

        await database.Tasks(notifier).UpdateAsync(team.Ana, team.TaskId, new(AssigneeId: team.Bia));

        Assert.Equal(new string('a', 39), Assert.Single(notifier.Activities).Activity.To);
    }

    // ---------- excluir ----------

    [Fact]
    public async Task A_deleted_task_takes_its_comments_and_leaves_the_board()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        await database.Comments().AddAsync(team.Bia, team.TaskId, "Que cor?");
        var notifier = new FakeNotifier();

        var change = await database.Tasks(notifier).DeleteAsync(team.Bia, team.TaskId);

        Assert.Equal([team.TaskId], change.Removed);
        Assert.Equal(change, Assert.Single(notifier.Board));
        Assert.Equal(ActivityTypes.Deleted, Assert.Single(notifier.Activities).Activity.Type);
        Assert.Empty(await database.Tasks().GetAllAsync(team.Ana, team.ProjectId));
        using var db = database.CreateContext();
        Assert.Empty(await db.TaskComments.ToListAsync());
    }

    [Fact]
    public async Task Who_cannot_edit_the_column_cannot_delete_or_comment()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        var columns = (await database.Tasks().GetBoardAsync(team.Ana, team.ProjectId)).Columns;
        await database.Projects().SetMemberPermissionsAsync(
            team.Ana, team.ProjectId, team.Bia, new(false, columns.Select(c => c.Id).ToList()));

        await Assert.ThrowsAsync<ForbiddenException>(() => database.Tasks().DeleteAsync(team.Bia, team.TaskId));
        await Assert.ThrowsAsync<ForbiddenException>(() => database.Comments().AddAsync(team.Bia, team.TaskId, "Oi"));
        await Assert.ThrowsAsync<NotFoundException>(() => database.Tasks().DeleteAsync(team.Davi, team.TaskId));
    }

    // ---------- comentários ----------

    [Fact]
    public async Task Everyone_in_the_project_talks_and_a_stranger_sees_nothing()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        var notifier = new FakeNotifier();

        await database.Comments(notifier).AddAsync(team.Ana, team.TaskId, "  Que cor?  ");
        await database.Comments(notifier).AddAsync(team.Bia, team.TaskId, "Verde");

        var comments = await database.Comments().ListAsync(team.Bia, team.TaskId);
        Assert.Equal(["Que cor?", "Verde"], comments.Select(c => c.Text));
        Assert.Equal([team.Ana, team.Bia], comments.Select(c => c.Author.UserId!.Value));
        Assert.All(notifier.Activities, a => Assert.Equal(ActivityTypes.Commented, a.Activity.Type));

        await Assert.ThrowsAsync<NotFoundException>(() => database.Comments().ListAsync(team.Davi, team.TaskId));
        await Assert.ThrowsAsync<NotFoundException>(() => database.Comments().AddAsync(team.Davi, team.TaskId, "Oi"));
    }

    [Fact]
    public async Task Each_one_deletes_their_own_comment_and_the_owner_deletes_any()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        await database.Comments().AddAsync(team.Ana, team.TaskId, "Da Ana");
        await database.Comments().AddAsync(team.Bia, team.TaskId, "Da Bia");
        var comments = await database.Comments().ListAsync(team.Ana, team.TaskId);

        await Assert.ThrowsAsync<NotFoundException>(() =>
            database.Comments().DeleteAsync(team.Bia, team.TaskId, comments[0].Id));
        await database.Comments().DeleteAsync(team.Ana, team.TaskId, comments[1].Id);
        await database.Comments().DeleteAsync(team.Ana, team.TaskId, comments[0].Id);

        Assert.Empty(await database.Comments().ListAsync(team.Ana, team.TaskId));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    public async Task An_empty_comment_is_refused(string? text)
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        await Assert.ThrowsAsync<BadRequestException>(() =>
            database.Comments().AddAsync(team.Ana, team.TaskId, text!));
    }

    // ---------- busca e estatísticas ----------

    [Theory]
    [InlineData("PORTAO", 1)]
    [InlineData("verde água", 1)]
    [InlineData("%", 0)] // é texto, não um curinga do SQL
    [InlineData("  ", 0)]
    [InlineData("img", 0)] // o código da imagem não é texto da pessoa
    public async Task The_search_ignores_accents_and_case(string search, int found)
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        await database.Tasks().UpdateAsync(team.Ana, team.TaskId, new(Description: "Tinta VERDE ÁGUA\n[[img:7]]"));

        Assert.Equal(found, (await database.Tasks().SearchAsync(team.Bia, search)).Total);
        Assert.Equal(0, (await database.Tasks().SearchAsync(team.Davi, search)).Total);
    }

    [Fact]
    public async Task The_search_sends_a_page_and_says_how_many_there_are()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        using (var db = database.CreateContext())
        {
            for (var i = 0; i < TaskRules.SearchLimit + 5; i++)
            {
                var task = new TaskItem { ProjectId = team.ProjectId, Status = "backlog" };
                task.SetText($"Conta {i}", "");
                db.Tasks.Add(task);
            }
            await db.SaveChangesAsync();
        }

        var result = await database.Tasks().SearchAsync(team.Ana, "conta");

        Assert.Equal((TaskRules.SearchLimit + 5, TaskRules.SearchLimit), (result.Total, result.Tasks.Count));
    }

    [Fact]
    public async Task The_statistics_cover_one_project_or_all_of_them()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        var other = await database.Projects().CreateAsync(team.Bia, new("Só da Bia", "teal", "solid"));
        await database.Tasks().CreateAsync(team.Bia, new(other.Id, "Dela", "", "low"));

        Assert.Single((await database.Tasks().GetStatsAsync(team.Bia, team.ProjectId)).Tasks);
        var all = await database.Tasks().GetStatsAsync(team.Bia, null);
        Assert.Equal((2, 2), (all.Tasks.Count, all.Events.Count));
        await Assert.ThrowsAsync<NotFoundException>(() => database.Tasks().GetStatsAsync(team.Ana, other.Id));
    }

    // ---------- limites ----------

    [Fact]
    public async Task A_project_has_a_maximum_of_tasks()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        using (var db = database.CreateContext())
        {
            db.Tasks.AddRange(Enumerable.Range(1, TaskRules.MaxTasksPerProject - 1)
                .Select(i => new TaskItem { ProjectId = team.ProjectId, Title = $"T{i}", Status = "backlog", Position = i }));
            await db.SaveChangesAsync();
        }

        await Assert.ThrowsAsync<BadRequestException>(() =>
            database.Tasks().CreateAsync(team.Ana, new(team.ProjectId, "Uma a mais", "", "low")));
    }

    [Fact]
    public async Task A_person_has_a_maximum_of_projects()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();
        using (var db = database.CreateContext())
        {
            db.Projects.AddRange(Enumerable.Range(1, ProjectRules.MaxPerPerson)
                .Select(i => new Project { OwnerId = ana, Name = $"P{i}" }));
            await db.SaveChangesAsync();
        }

        await Assert.ThrowsAsync<BadRequestException>(() =>
            database.Projects().CreateAsync(ana, new("Um a mais", "teal", "solid")));
    }

    [Fact]
    public async Task The_storage_of_each_person_has_a_limit()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        using (var db = database.CreateContext())
        {
            // Size é o que conta: não precisa de 200 MB de verdade
            db.Attachments.Add(new TaskAttachment
            {
                OwnerId = team.Ana, FileName = "a.txt", ContentType = "text/plain",
                Size = AttachmentRules.MaxStoragePerPerson - 1,
            });
            await db.SaveChangesAsync();
        }

        await Assert.ThrowsAsync<BadRequestException>(() =>
            database.Attachments().UploadAsync(team.Ana, team.TaskId, File("nota.txt", "oi")));
        await database.Attachments().UploadAsync(team.Bia, team.TaskId, File("nota.txt", "oi"));
    }

    [Theory]
    [InlineData(200_000, null, null)]
    [InlineData(0, 6, null)]
    [InlineData(0, null, 51)]
    public async Task Text_labels_and_checklist_have_limits(int description, int? labels, int? items)
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        await Assert.ThrowsAsync<BadRequestException>(() => database.Tasks().UpdateAsync(team.Ana, team.TaskId, new(
            Description: new string('a', description),
            Labels: labels is null ? null : Enumerable.Range(0, labels.Value).Select(i => $"e{i}").ToList(),
            Checklist: items is null ? null : Enumerable.Range(0, items.Value).Select(i => new ChecklistItem($"i{i}", false)).ToList())));
    }

    // ---------- arquivos ----------

    [Fact]
    public async Task A_file_that_is_not_what_its_name_says_is_refused()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        await Assert.ThrowsAsync<BadRequestException>(() =>
            database.Attachments().UploadAsync(team.Ana, team.TaskId, File("foto.png", "<script>")));
        await Assert.ThrowsAsync<BadRequestException>(() =>
            database.Attachments().UploadInlineAsync(team.Ana, File("foto.png", "<script>")));
    }

    [Fact]
    public async Task A_giant_image_number_in_the_text_is_ignored()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        await database.Tasks().UpdateAsync(team.Ana, team.TaskId, new(Description: "[[img:99999999999]]"));

        Assert.Equal("[[img:99999999999]]", (await TaskOfAsync(database, team)).Description);
    }

    // ---------- colunas, dono e trava ----------

    [Fact]
    public async Task The_columns_can_change_order()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        var ids = (await database.Tasks().GetBoardAsync(team.Ana, team.ProjectId)).Columns.Select(c => c.Id).Reverse().ToList();

        var change = await database.Projects().ReorderColumnsAsync(team.Ana, team.ProjectId, ids);

        Assert.Equal(ids, change.Columns!.Select(c => c.Id));
        Assert.Equal(ids, (await database.Tasks().GetBoardAsync(team.Ana, team.ProjectId)).Columns.Select(c => c.Id));
        await Assert.ThrowsAsync<ConflictException>(() =>
            database.Projects().ReorderColumnsAsync(team.Ana, team.ProjectId, ids[1..]));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            database.Projects().ReorderColumnsAsync(team.Bia, team.ProjectId, ids));
    }

    [Fact]
    public async Task The_owner_passes_the_project_on_and_stays_as_admin()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            database.Projects().TransferAsync(team.Bia, team.ProjectId, team.Bia));
        await Assert.ThrowsAsync<NotFoundException>(() =>
            database.Projects().TransferAsync(team.Ana, team.ProjectId, team.Davi));

        await database.Projects().TransferAsync(team.Ana, team.ProjectId, team.Bia);

        Assert.Equal("owner", (await database.Projects().GetAllAsync(team.Bia)).Single(p => p.Id == team.ProjectId).Role);
        Assert.Equal("admin", (await database.Projects().GetAllAsync(team.Ana)).Single(p => p.Id == team.ProjectId).Role);
    }

    [Fact]
    public async Task Only_the_owner_unlocks_the_project()
    {
        using var database = new TestDatabase();
        var team = await SeedAsync(database);
        using (var db = database.CreateContext())
            await db.Projects.ExecuteUpdateAsync(s => s.SetProperty(p => p.TasksLocked, true));

        await Assert.ThrowsAsync<ForbiddenException>(() => database.Tasks().DeleteAsync(team.Ana, team.TaskId));
        await Assert.ThrowsAsync<ForbiddenException>(() => database.Projects().UnlockAsync(team.Bia, team.ProjectId));

        await database.Projects().UnlockAsync(team.Ana, team.ProjectId);
        await database.Tasks().DeleteAsync(team.Ana, team.TaskId);
    }

    private static FormFile File(string name, string content)
    {
        var bytes = Encoding.UTF8.GetBytes(content);
        return new FormFile(new MemoryStream(bytes), 0, bytes.Length, "file", name);
    }
}
