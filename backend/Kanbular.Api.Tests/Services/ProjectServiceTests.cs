using Kanbular.Api.Dtos;
using Kanbular.Api.Errors;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kanbular.Api.Tests.Services;

// Testes dos services: usam um banco de verdade (SQLite em memória), mas sem HTTP.
// Cada teste segue o roteiro "Arrange, Act, Assert": prepara, executa, confere.
public class ProjectServiceTests
{
    // NullLogger: um logger que joga tudo fora (no teste ninguém lê o log)
    private static ProjectService CreateService(TestDatabase database) =>
        new(database.CreateContext(), NullLogger<ProjectService>.Instance);

    private static TaskService CreateTaskService(TestDatabase database) =>
        new(database.CreateContext(), NullLogger<TaskService>.Instance);

    [Fact]
    public async Task A_new_project_starts_with_the_four_default_columns()
    {
        using var database = new TestDatabase();
        var userId = await database.AddUserAsync();

        var project = await CreateService(database).CreateAsync(userId, new("Site novo", "blue", "solid"));

        Assert.Equal("Site novo", project.Name);
        Assert.Equal(["backlog", "todo", "in-progress", "done"], project.Columns.Select(c => c.Key));
    }

    [Fact]
    public async Task An_invalid_project_is_refused_with_the_reason()
    {
        using var database = new TestDatabase();
        var userId = await database.AddUserAsync();

        // Assert.ThrowsAsync: o teste passa só se o código lançar esse erro
        var error = await Assert.ThrowsAsync<BadRequestException>(() =>
            CreateService(database).CreateAsync(userId, new("Site", "arco-iris", "solid")));

        Assert.Equal("Cor inválida.", error.Message);
    }

    [Fact]
    public async Task The_main_project_is_created_only_once()
    {
        using var database = new TestDatabase();
        var userId = await database.AddUserAsync();

        await CreateService(database).GetAllAsync(userId);
        var projects = await CreateService(database).GetAllAsync(userId);

        var main = Assert.Single(projects);
        Assert.True(main.IsMain);
        Assert.Equal("Principal", main.Name);
    }

    [Fact]
    public async Task The_main_project_cannot_be_deleted()
    {
        using var database = new TestDatabase();
        var userId = await database.AddUserAsync();
        var main = (await CreateService(database).GetAllAsync(userId)).Single();

        await Assert.ThrowsAsync<BadRequestException>(() => CreateService(database).DeleteAsync(userId, main.Id));
    }

    [Fact]
    public async Task Nobody_can_change_someone_elses_project()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync("ana@kanbular.dev");
        var bia = await database.AddUserAsync("bia@kanbular.dev");
        var project = await CreateService(database).CreateAsync(ana, new("Da Ana", "blue", "solid"));

        // pra Bia, o projeto da Ana nem existe
        await Assert.ThrowsAsync<NotFoundException>(() =>
            CreateService(database).UpdateAsync(bia, project.Id, new("Roubado", "red", "solid", false)));
    }

    [Fact]
    public async Task Deleting_a_column_with_moveTo_sends_its_tasks_to_the_end_of_the_other_column()
    {
        using var database = new TestDatabase();
        var userId = await database.AddUserAsync();
        var project = await CreateService(database).CreateAsync(userId, new("Quadro", "blue", "solid"));
        var tasks = CreateTaskService(database);

        // "Já em A Fazer" vai pra coluna todo; as outras duas ficam no backlog
        var already = await tasks.CreateAsync(userId, new(project.Id, "Já em A Fazer", "", "low"));
        await tasks.MoveAsync(userId, already.Id, new MoveTaskRequest("todo", 0));
        var first = await tasks.CreateAsync(userId, new(project.Id, "Primeira", "", "low"));
        var second = await tasks.CreateAsync(userId, new(project.Id, "Segunda", "", "low"));

        var backlog = project.Columns.Single(c => c.Key == "backlog");
        await CreateService(database).DeleteColumnAsync(userId, project.Id, backlog.Id, moveTo: "todo");

        // service novo = AppDbContext novo, que lê do banco (o antigo ainda lembra
        // das tasks no backlog). Na API isso é automático: um por requisição.
        var todo = await CreateTaskService(database).GetAllAsync(userId, project.Id);
        Assert.Equal(
            ["Já em A Fazer", "Primeira", "Segunda"],
            todo.Where(t => t.Status == "todo").OrderBy(t => t.Position).Select(t => t.Title));

        // o histórico registra a saída do backlog (usado nas estatísticas)
        using var db = database.CreateContext();
        Assert.Equal(2, await db.TaskEvents.CountAsync(e => e.FromStatus == "backlog" && e.ToStatus == "todo"
                                                          && (e.TaskId == first.Id || e.TaskId == second.Id)));
    }
}
