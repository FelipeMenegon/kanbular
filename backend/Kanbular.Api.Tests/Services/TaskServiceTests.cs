using Kanbular.Api.Dtos;
using Kanbular.Api.Errors;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kanbular.Api.Tests.Services;

public class TaskServiceTests
{
    private static TaskService CreateService(TestDatabase database) =>
        new(database.CreateContext(), NullLogger<TaskService>.Instance);

    // um usuário com um projeto (as 4 colunas padrão) pronto pra receber tasks
    private static async Task<(int UserId, int ProjectId)> SeedProjectAsync(TestDatabase database)
    {
        var userId = await database.AddUserAsync();
        var projects = new ProjectService(database.CreateContext(), NullLogger<ProjectService>.Instance);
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
        var second = await service.CreateAsync(userId, new(projectId, "Segunda", "", "high"));

        Assert.Equal("backlog", second.Status);
        Assert.Equal(1, second.Position);
    }

    [Fact]
    public async Task Creating_a_task_records_it_in_the_history()
    {
        using var database = new TestDatabase();
        var (userId, projectId) = await SeedProjectAsync(database);

        var task = await CreateService(database).CreateAsync(userId, new(projectId, "Nova", "", "low"));

        using var db = database.CreateContext();
        var created = await db.TaskEvents.SingleAsync(e => e.TaskId == task.Id);
        Assert.Null(created.FromStatus);
        Assert.Equal("backlog", created.ToStatus);
    }

    [Fact]
    public async Task Moving_a_task_renumbers_both_columns()
    {
        using var database = new TestDatabase();
        var (userId, projectId) = await SeedProjectAsync(database);
        var service = CreateService(database);
        var a = await service.CreateAsync(userId, new(projectId, "A", "", "low"));
        var b = await service.CreateAsync(userId, new(projectId, "B", "", "low"));
        var c = await service.CreateAsync(userId, new(projectId, "C", "", "low"));

        // tira a B do meio do backlog e põe em "done"
        await service.MoveAsync(userId, b.Id, new MoveTaskRequest("done", 0));

        var tasks = await service.GetAllAsync(userId, projectId);
        var backlog = tasks.Where(t => t.Status == "backlog").OrderBy(t => t.Position).ToList();
        Assert.Equal(["A", "C"], backlog.Select(t => t.Title));
        Assert.Equal([0, 1], backlog.Select(t => t.Position));
        Assert.Equal("done", tasks.Single(t => t.Id == b.Id).Status);
    }

    [Fact]
    public async Task Moving_to_a_column_that_does_not_exist_is_refused()
    {
        using var database = new TestDatabase();
        var (userId, projectId) = await SeedProjectAsync(database);
        var task = await CreateService(database).CreateAsync(userId, new(projectId, "A", "", "low"));

        var error = await Assert.ThrowsAsync<BadRequestException>(() =>
            CreateService(database).MoveAsync(userId, task.Id, new MoveTaskRequest("coluna-fantasma", 0)));

        Assert.Equal("Coluna inválida.", error.Message);
    }

    [Fact]
    public async Task Nobody_sees_someone_elses_tasks()
    {
        using var database = new TestDatabase();
        var (anaId, projectId) = await SeedProjectAsync(database);
        await CreateService(database).CreateAsync(anaId, new(projectId, "Da Ana", "", "low"));
        var biaId = await database.AddUserAsync("bia@kanbular.dev");

        var allOfBia = await CreateService(database).GetAllAsync(biaId, projectId: null);

        Assert.Empty(allOfBia);
        await Assert.ThrowsAsync<NotFoundException>(() => CreateService(database).GetAllAsync(biaId, projectId));
    }
}
