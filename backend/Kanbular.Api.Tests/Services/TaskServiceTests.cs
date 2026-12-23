using Kanbular.Api.Dtos;
using Kanbular.Api.Errors;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Tests.Services;

public class TaskServiceTests
{
    private static TaskService CreateService(TestDatabase database) =>
        database.Tasks();

    // um usuário com um projeto (as 4 colunas padrão) pronto pra receber tasks
    private static async Task<(int UserId, int ProjectId)> SeedProjectAsync(TestDatabase database)
    {
        var userId = await database.AddUserAsync();
        var projects = database.Projects();
        var project = await projects.CreateAsync(userId, new("Quadro", "blue", "solid"));
        return (userId, project.Id);
    }

    [Fact]
    public async Task A_new_task_goes_to_the_end_of_the_first_column()
    {
        using var database = new TestDatabase();
        var (userId, projectId) = await SeedProjectAsync(database);
        var service = CreateService(database);

        await service.CreateAsync(userId, new(projectId, "Primeira", "", "low"));
        await service.CreateAsync(userId, new(projectId, "Segunda", "", "high"));

        var tasks = await service.GetAllAsync(userId, projectId);
        Assert.All(tasks, t => Assert.Equal("backlog", t.Status));
        Assert.Equal(["Primeira", "Segunda"], tasks.OrderBy(t => t.Position).Select(t => t.Title));
    }

    [Fact]
    public async Task Creating_a_task_records_it_in_the_history()
    {
        using var database = new TestDatabase();
        var (userId, projectId) = await SeedProjectAsync(database);

        var task = await AddTaskAsync(database, userId, projectId, "Nova");

        using var db = database.CreateContext();
        var created = await db.TaskEvents.SingleAsync(e => e.TaskId == task.Id);
        Assert.Null(created.FromStatus);
        Assert.Equal("backlog", created.ToStatus);
    }

    // ---------- mover ----------

    private static async Task<TaskResponse> AddTaskAsync(
        TestDatabase database, int userId, int projectId, string title) =>
        Assert.Single((await CreateService(database).CreateAsync(userId, new(projectId, title, "", "low"))).Tasks);

    // os títulos da coluna, na ordem das posições
    private static async Task<string> OrderAsync(TestDatabase database, int userId, int projectId, string status) =>
        string.Join(" ", (await CreateService(database).GetAllAsync(userId, projectId))
            .Where(t => t.Status == status).OrderBy(t => t.Position).Select(t => t.Title));

    // backlog com A, B, C, D já em ordem manual
    private static async Task<(int UserId, int ProjectId, Dictionary<string, int> Ids)> SeedManualColumnAsync(
        TestDatabase database)
    {
        var (userId, projectId) = await SeedProjectAsync(database);
        var ids = new Dictionary<string, int>();
        foreach (var title in new[] { "A", "B", "C", "D" })
            ids[title] = (await AddTaskAsync(database, userId, projectId, title)).Id;

        var board = await CreateService(database).GetBoardAsync(userId, projectId);
        await database.Projects().SortColumnAsync(userId, projectId, board.Columns[0].Id, "manual");
        return (userId, projectId, ids);
    }

    [Fact]
    public async Task Dropping_a_task_between_two_others_saves_only_that_task()
    {
        using var database = new TestDatabase();
        var (userId, projectId, ids) = await SeedManualColumnAsync(database);

        var change = await CreateService(database)
            .MoveAsync(userId, ids["D"], new("backlog", BeforeId: ids["B"], AfterId: ids["A"]));

        Assert.Equal("A D B C", await OrderAsync(database, userId, projectId, "backlog"));
        Assert.Equal(ids["D"], Assert.Single(change.Moves).Id); // só uma linha mudou
        Assert.Null(change.Columns);
    }

    [Fact]
    public async Task Dropping_at_the_top_and_at_the_end_works()
    {
        using var database = new TestDatabase();
        var (userId, projectId, ids) = await SeedManualColumnAsync(database);

        await CreateService(database).MoveAsync(userId, ids["C"], new("backlog", BeforeId: ids["A"]));
        await CreateService(database).MoveAsync(userId, ids["A"], new("backlog", AfterId: ids["D"]));

        Assert.Equal("C B D A", await OrderAsync(database, userId, projectId, "backlog"));
    }

    [Fact]
    public async Task When_there_is_no_room_left_the_column_is_renumbered()
    {
        using var database = new TestDatabase();
        var (userId, projectId, ids) = await SeedManualColumnAsync(database);

        // C e D se revezam logo abaixo da A: cada vez o vão cai pela metade e,
        // em algum momento, acaba
        await CreateService(database).MoveAsync(userId, ids["D"], new("backlog", AfterId: ids["A"]));
        for (var i = 0; i < 20; i++)
        {
            await CreateService(database).MoveAsync(userId, ids["C"], new("backlog", AfterId: ids["A"]));
            Assert.Equal("A C D B", await OrderAsync(database, userId, projectId, "backlog"));
            await CreateService(database).MoveAsync(userId, ids["D"], new("backlog", AfterId: ids["A"]));
            Assert.Equal("A D C B", await OrderAsync(database, userId, projectId, "backlog"));
        }

        var positions = (await CreateService(database).GetAllAsync(userId, projectId)).Select(t => t.Position);
        Assert.Equal(4, positions.Distinct().Count());
    }

    [Fact]
    public async Task Dropping_in_a_column_sorted_by_date_keeps_what_people_were_seeing_and_makes_it_manual()
    {
        using var database = new TestDatabase();
        var (userId, projectId) = await SeedProjectAsync(database);
        var a = await AddTaskAsync(database, userId, projectId, "A");
        await AddTaskAsync(database, userId, projectId, "B");
        var c = await AddTaskAsync(database, userId, projectId, "C");

        // na tela (mais recentes primeiro): C B A. Solta a A entre a C e a B
        var change = await CreateService(database).MoveAsync(userId, a.Id, new("backlog", AfterId: c.Id));

        Assert.Equal("C A B", await OrderAsync(database, userId, projectId, "backlog"));
        Assert.Equal("manual", change.Columns!.Single(x => x.Key == "backlog").Sort);
    }

    [Fact]
    public async Task If_someone_moved_the_task_below_the_one_above_is_used()
    {
        using var database = new TestDatabase();
        var (userId, projectId, ids) = await SeedManualColumnAsync(database);

        // enquanto a pessoa arrasta a D pra cima da B, outra leva a B embora
        await CreateService(database).MoveAsync(userId, ids["B"], new("todo"));
        await CreateService(database).MoveAsync(userId, ids["D"], new("backlog", BeforeId: ids["B"], AfterId: ids["A"]));

        Assert.Equal("A D C", await OrderAsync(database, userId, projectId, "backlog"));
        Assert.Equal("B", await OrderAsync(database, userId, projectId, "todo"));
    }

    [Fact]
    public async Task Changing_only_the_column_goes_to_the_end_and_keeps_the_sort()
    {
        using var database = new TestDatabase();
        var (userId, projectId, ids) = await SeedManualColumnAsync(database);

        await CreateService(database).MoveAsync(userId, ids["B"], new("todo", Append: true));
        var change = await CreateService(database).MoveAsync(userId, ids["A"], new("todo", Append: true));

        Assert.Equal("B A", await OrderAsync(database, userId, projectId, "todo"));
        Assert.Null(change.Columns); // "todo" continua por data
    }

    // ---------- versão e edição ----------

    [Fact]
    public async Task Each_change_gets_the_next_version_and_a_refused_one_gets_none()
    {
        using var database = new TestDatabase();
        var (userId, projectId) = await SeedProjectAsync(database);
        var notifier = new FakeNotifier();

        var created = await database.Tasks(notifier).CreateAsync(userId, new(projectId, "A", "", "low"));
        var id = created.Tasks[0].Id;
        await Assert.ThrowsAsync<BadRequestException>(() =>
            database.Tasks(notifier).MoveAsync(userId, id, new("coluna-fantasma")));
        var edited = await database.Tasks(notifier).UpdateAsync(userId, id, new(Title: "B"));

        Assert.Equal(created.Version + 1, edited.Version);
        Assert.Equal([created, edited], notifier.Board); // os outros recebem o mesmo que a resposta
        Assert.Equal(edited.Version, (await CreateService(database).GetBoardAsync(userId, projectId)).Version);
    }

    [Fact]
    public async Task Editing_changes_only_the_fields_that_came()
    {
        using var database = new TestDatabase();
        var (userId, projectId) = await SeedProjectAsync(database);
        var task = await AddTaskAsync(database, userId, projectId, "Antigo");

        // duas pessoas com a mesma tarefa aberta: uma salva o título, a outra a descrição
        await CreateService(database).UpdateAsync(userId, task.Id, new(Title: "Novo"));
        await CreateService(database).UpdateAsync(userId, task.Id, new(Description: "Detalhes"));

        var saved = Assert.Single(await CreateService(database).GetAllAsync(userId, projectId));
        Assert.Equal(("Novo", "Detalhes", "low"), (saved.Title, saved.Description, saved.Priority));
    }

    [Theory]
    [InlineData("  ", null)]
    [InlineData(null, "urgentíssima")]
    public async Task An_invalid_edit_is_refused(string? title, string? priority)
    {
        using var database = new TestDatabase();
        var (userId, projectId) = await SeedProjectAsync(database);
        var task = await AddTaskAsync(database, userId, projectId, "A");

        await Assert.ThrowsAsync<BadRequestException>(() =>
            CreateService(database).UpdateAsync(userId, task.Id, new(Title: title, Priority: priority)));
    }

    [Fact]
    public async Task Moving_to_a_column_that_does_not_exist_is_refused()
    {
        using var database = new TestDatabase();
        var (userId, projectId) = await SeedProjectAsync(database);
        var task = await AddTaskAsync(database, userId, projectId, "A");

        var error = await Assert.ThrowsAsync<BadRequestException>(() =>
            CreateService(database).MoveAsync(userId, task.Id, new MoveTaskRequest("coluna-fantasma")));

        Assert.Equal("Coluna inválida.", error.Message);
    }

    [Fact]
    public async Task Nobody_sees_someone_elses_tasks()
    {
        using var database = new TestDatabase();
        var (anaId, projectId) = await SeedProjectAsync(database);
        await CreateService(database).CreateAsync(anaId, new(projectId, "Da Ana", "", "low"));
        var biaId = await database.AddUserAsync("bia@kanbular.dev");

        Assert.Empty((await CreateService(database).GetStatsAsync(biaId, projectId: null)).Tasks);
        Assert.Equal(0, (await CreateService(database).SearchAsync(biaId, "ana")).Total);
        await Assert.ThrowsAsync<NotFoundException>(() => CreateService(database).GetAllAsync(biaId, projectId));
    }
}
