using Kanbular.Api.Data;
using Kanbular.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Controllers;

// Cada task pertence a um projeto, e as colunas (status) são por projeto:
// posições, reordenação e movimentação nunca misturam tasks de projetos diferentes.
// só quem está logado (tem o cookie de sessão) passa; os outros recebem 401
[Authorize]
[ApiController]
[Route("api/tasks")]
public class TasksController : ControllerBase
{
    private readonly AppDbContext _db;

    public TasksController(AppDbContext db)
    {
        _db = db;
    }

    // quem está logado (o id que está no crachá do cookie)
    private int UserId => User.GetUserId();

    // só o que é de quem está logado: task de outra pessoa devolve 404
    private IQueryable<Project> MyProjects => _db.ProjectsOf(UserId);
    private IQueryable<TaskItem> MyTasks => _db.TasksOf(UserId);

    // GET /api/tasks?projectId=1
    // sem projectId devolve as tasks de todos os projetos (busca da página "Meus Projetos")
    [HttpGet]
    public async Task<ActionResult<List<TaskItem>>> GetAll([FromQuery] int? projectId)
    {
        if (projectId is null)
        {
            return await MyTasks
                .OrderBy(t => t.ProjectId)
                .ThenBy(t => t.Position)
                .ToListAsync();
        }

        if (!await MyProjects.AnyAsync(p => p.Id == projectId)) return NotFound();

        return await _db.Tasks
            .Where(t => t.ProjectId == projectId)
            .OrderBy(t => t.Position)
            .ToListAsync();
    }

    // GET /api/tasks/events?projectId=1
    // histórico de colunas das tasks (sem projectId = todos os projetos), usado pelas estatísticas
    [HttpGet("events")]
    public async Task<ActionResult<List<TaskEvent>>> GetEvents([FromQuery] int? projectId)
    {
        var events = _db.TaskEventsOf(UserId);

        if (projectId is not null)
        {
            if (!await MyProjects.AnyAsync(p => p.Id == projectId)) return NotFound();
            events = events.Where(e => e.ProjectId == projectId);
        }

        return await events.OrderBy(e => e.CreatedAt).ThenBy(e => e.Id).ToListAsync();
    }

    // POST /api/tasks
    [HttpPost]
    public async Task<ActionResult<TaskItem>> Create(CreateTaskRequest request)
    {
        if (!await MyProjects.AnyAsync(p => p.Id == request.ProjectId))
            return BadRequest("Projeto não encontrado.");

        // a task nova entra no fim da primeira coluna do projeto
        var firstColumn = await _db.Columns
            .Where(c => c.ProjectId == request.ProjectId)
            .OrderBy(c => c.Position)
            .Select(c => c.Key)
            .FirstOrDefaultAsync();
        if (firstColumn is null) return BadRequest("O projeto não tem colunas.");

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
        await InlineImages.SyncAsync(_db, task, UserId);

        return task;
    }

    // PUT /api/tasks/5
    [HttpPut("{id}")]
    public async Task<ActionResult<TaskItem>> Update(int id, UpdateTaskRequest request)
    {
        var task = await MyTasks.FirstOrDefaultAsync(t => t.Id == id);
        if (task is null) return NotFound();

        task.Title = request.Title;
        task.Description = request.Description;
        task.Priority = request.Priority;

        await _db.SaveChangesAsync();
        await InlineImages.SyncAsync(_db, task, UserId);

        return task;
    }

    // PUT /api/tasks/reorder
    // salva a ordem completa de uma coluna (usado pelo drag and drop, que pode
    // reordenar a coluna inteira quando ela estava ordenada por data)
    [HttpPut("reorder")]
    public async Task<IActionResult> Reorder(ReorderColumnRequest request)
    {
        if (request.TaskIds.Count == 0) return BadRequest("A lista de tasks está vazia.");

        // só tasks de quem está logado: se alguma for de outra pessoa, a conta não fecha e dá 404
        var moved = await MyTasks.Where(t => request.TaskIds.Contains(t.Id)).ToListAsync();
        if (moved.Count != request.TaskIds.Distinct().Count()) return NotFound();

        // o projeto vem das próprias tasks; todas precisam ser do mesmo
        var projectId = moved[0].ProjectId;
        if (moved.Any(t => t.ProjectId != projectId))
            return BadRequest("As tasks precisam ser do mesmo projeto.");

        if (!await ColumnExistsAsync(projectId, request.Status)) return BadRequest("Coluna inválida.");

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

        return NoContent();
    }

    // PUT /api/tasks/5/move
    [HttpPut("{id}/move")]
    public async Task<IActionResult> Move(int id, MoveTaskRequest request)
    {
        var task = await MyTasks.FirstOrDefaultAsync(t => t.Id == id);
        if (task is null) return NotFound();

        if (!await ColumnExistsAsync(task.ProjectId, request.Status)) return BadRequest("Coluna inválida.");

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

        return NoContent();
    }

    // a coluna (Key) existe no projeto?
    private Task<bool> ColumnExistsAsync(int projectId, string key) =>
        _db.Columns.AnyAsync(c => c.ProjectId == projectId && c.Key == key);
}
