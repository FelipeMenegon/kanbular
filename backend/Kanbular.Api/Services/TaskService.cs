using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Cada task pertence a um projeto, e as colunas (status) são por projeto:
// posições, reordenação e movimentação nunca misturam tasks de projetos diferentes.
public class TaskService
{
    private readonly AppDbContext _db;
    private readonly ILogger<TaskService> _logger;

    public TaskService(AppDbContext db, ILogger<TaskService> logger)
    {
        _db = db;
        _logger = logger;
    }

    // sem projectId devolve as tasks de todos os projetos (busca da página "Meus Projetos")
    public async Task<List<TaskResponse>> GetAllAsync(int userId, int? projectId)
    {
        List<TaskItem> tasks;

        if (projectId is null)
        {
            tasks = await _db.TasksOf(userId)
                .OrderBy(t => t.ProjectId)
                .ThenBy(t => t.Position)
                .ToListAsync();
        }
        else
        {
            await EnsureProjectExistsAsync(userId, projectId.Value);

            tasks = await _db.Tasks
                .Where(t => t.ProjectId == projectId)
                .OrderBy(t => t.Position)
                .ToListAsync();
        }

        return tasks.Select(TaskResponse.From).ToList();
    }

    // histórico de colunas das tasks (sem projectId = todos os projetos), usado pelas estatísticas
    public async Task<List<TaskEventResponse>> GetEventsAsync(int userId, int? projectId)
    {
        var events = _db.TaskEventsOf(userId);

        if (projectId is not null)
        {
            await EnsureProjectExistsAsync(userId, projectId.Value);
            events = events.Where(e => e.ProjectId == projectId);
        }

        var list = await events.OrderBy(e => e.CreatedAt).ThenBy(e => e.Id).ToListAsync();
        return list.Select(TaskEventResponse.From).ToList();
    }

    public async Task<TaskResponse> CreateAsync(int userId, CreateTaskRequest request)
    {
        if (!await _db.ProjectsOf(userId).AnyAsync(p => p.Id == request.ProjectId))
            throw new BadRequestException("Projeto não encontrado.");

        // a task nova entra no fim da primeira coluna do projeto
        var firstColumn = await _db.Columns
            .Where(c => c.ProjectId == request.ProjectId)
            .OrderBy(c => c.Position)
            .Select(c => c.Key)
            .FirstOrDefaultAsync()
            ?? throw new BadRequestException("O projeto não tem colunas.");

        var position = await _db.Tasks
            .CountAsync(t => t.ProjectId == request.ProjectId && t.Status == firstColumn);

        var task = new TaskItem
        {
            ProjectId = request.ProjectId,
            Title = request.Title,
            Description = request.Description,
            Priority = request.Priority,
            Status = firstColumn,
            Position = position,
        };

        _db.Tasks.Add(task);
        await _db.SaveChangesAsync();

        // o id só existe depois de salvar
        _db.TaskEvents.Add(TaskEvent.Created(task));
        await _db.SaveChangesAsync();
        await InlineImages.SyncAsync(_db, task, userId);

        _logger.LogInformation("Task {TaskId} criada no projeto {ProjectId}", task.Id, task.ProjectId);
        return TaskResponse.From(task);
    }

    public async Task<TaskResponse> UpdateAsync(int userId, int id, UpdateTaskRequest request)
    {
        var task = await FindTaskAsync(userId, id);

        task.Title = request.Title;
        task.Description = request.Description;
        task.Priority = request.Priority;

        await _db.SaveChangesAsync();
        await InlineImages.SyncAsync(_db, task, userId);

        return TaskResponse.From(task);
    }

    // salva a ordem completa de uma coluna (usado pelo drag and drop, que pode
    // reordenar a coluna inteira quando ela estava ordenada por data)
    public async Task ReorderAsync(int userId, ReorderColumnRequest request)
    {
        if (request.TaskIds.Count == 0) throw new BadRequestException("A lista de tasks está vazia.");

        // só tasks de quem está logado: se alguma for de outra pessoa, a conta não fecha e dá 404
        var moved = await _db.TasksOf(userId).Where(t => request.TaskIds.Contains(t.Id)).ToListAsync();
        if (moved.Count != request.TaskIds.Distinct().Count())
            throw new NotFoundException("Alguma das tasks não foi encontrada.");

        // o projeto vem das próprias tasks; todas precisam ser do mesmo
        var projectId = moved[0].ProjectId;
        if (moved.Any(t => t.ProjectId != projectId))
            throw new BadRequestException("As tasks precisam ser do mesmo projeto.");

        await EnsureColumnExistsAsync(projectId, request.Status);

        var tasks = await _db.Tasks
            .Where(t => t.ProjectId == projectId &&
                        (request.TaskIds.Contains(t.Id) || t.Status == request.Status))
            .ToListAsync();

        var byId = tasks.ToDictionary(t => t.Id);

        // colunas de onde alguma task saiu precisam ter as posições refeitas
        var oldStatuses = request.TaskIds
            .Select(id => byId[id].Status)
            .Where(s => s != request.Status)
            .Distinct()
            .ToList();

        for (var i = 0; i < request.TaskIds.Count; i++)
        {
            var task = byId[request.TaskIds[i]];
            var fromStatus = task.Status;
            task.Status = request.Status;
            task.Position = i;

            if (fromStatus != request.Status) _db.TaskEvents.Add(TaskEvent.Moved(task, fromStatus));
        }

        // tasks da coluna que não vieram na lista (não deveria acontecer) vão pro fim
        var position = request.TaskIds.Count;
        foreach (var task in tasks
                     .Where(t => t.Status == request.Status && !request.TaskIds.Contains(t.Id))
                     .OrderBy(t => t.Position))
            task.Position = position++;

        foreach (var oldStatus in oldStatuses)
        {
            var oldColumn = await _db.Tasks
                .Where(t => t.ProjectId == projectId &&
                            t.Status == oldStatus &&
                            !request.TaskIds.Contains(t.Id))
                .OrderBy(t => t.Position)
                .ToListAsync();

            for (var i = 0; i < oldColumn.Count; i++)
                oldColumn[i].Position = i;
        }

        await _db.SaveChangesAsync();
    }

    public async Task MoveAsync(int userId, int id, MoveTaskRequest request)
    {
        var task = await FindTaskAsync(userId, id);

        await EnsureColumnExistsAsync(task.ProjectId, request.Status);

        var oldStatus = task.Status;

        var column = await _db.Tasks
            .Where(t => t.ProjectId == task.ProjectId && t.Status == request.Status && t.Id != id)
            .OrderBy(t => t.Position)
            .ToListAsync();

        var position = Math.Clamp(request.Position, 0, column.Count);
        task.Status = request.Status;
        column.Insert(position, task);

        for (var i = 0; i < column.Count; i++)
            column[i].Position = i;

        if (oldStatus != request.Status)
        {
            _db.TaskEvents.Add(TaskEvent.Moved(task, oldStatus));

            var oldColumn = await _db.Tasks
                .Where(t => t.ProjectId == task.ProjectId && t.Status == oldStatus && t.Id != id)
                .OrderBy(t => t.Position)
                .ToListAsync();

            for (var i = 0; i < oldColumn.Count; i++)
                oldColumn[i].Position = i;
        }

        await _db.SaveChangesAsync();
    }

    // ---------- ajudantes ----------

    // só acha task do próprio usuário: a de outra pessoa dá 404
    private async Task<TaskItem> FindTaskAsync(int userId, int id) =>
        await _db.TasksOf(userId).FirstOrDefaultAsync(t => t.Id == id)
        ?? throw new NotFoundException("Task não encontrada.");

    private async Task EnsureProjectExistsAsync(int userId, int projectId)
    {
        if (!await _db.ProjectsOf(userId).AnyAsync(p => p.Id == projectId))
            throw new NotFoundException("Projeto não encontrado.");
    }

    // a coluna (Key) existe no projeto?
    private async Task EnsureColumnExistsAsync(int projectId, string key)
    {
        if (!await _db.Columns.AnyAsync(c => c.ProjectId == projectId && c.Key == key))
            throw new BadRequestException("Coluna inválida.");
    }
}
