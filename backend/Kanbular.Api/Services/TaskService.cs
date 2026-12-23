using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Realtime;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Cada task pertence a um projeto, e as colunas (status) são por projeto.
//
// Toda mudança segue o mesmo roteiro: BeginBoardWriteAsync (trava o quadro e
// lê a permissão), muda, CommitAsync, avisa os outros ao vivo. Quem fez a
// mudança recebe na resposta o mesmo BoardEvent que os outros recebem.
public class TaskService
{
    private const string TaskNotFound = "Task não encontrada.";

    private readonly AppDbContext _db;
    private readonly IBoardNotifier _notifier;
    private readonly ActivityService _activities;
    private readonly ILogger<TaskService> _logger;

    public TaskService(
        AppDbContext db, IBoardNotifier notifier, ActivityService activities, ILogger<TaskService> logger)
    {
        _db = db;
        _notifier = notifier;
        _activities = activities;
        _logger = logger;
    }

    // ---------- ler ----------

    // o quadro inteiro, pra abrir a tela
    public async Task<BoardResponse> GetBoardAsync(int userId, int projectId)
    {
        // A versão é lida ANTES das tasks. Se alguém mexer bem no meio, as tasks
        // já vêm com a mudança e o aviso dela chega depois: aplicar de novo não
        // muda nada. Na ordem contrária, a mudança se perderia.
        var access = await _db.GetAccessAsync(userId, projectId);

        var columns = await _db.Columns.AsNoTracking()
            .Where(c => c.ProjectId == projectId)
            .OrderBy(c => c.Position)
            .ToListAsync();
        var tasks = await _db.Tasks.AsNoTracking()
            .Where(t => t.ProjectId == projectId)
            .OrderBy(t => t.Position)
            .ToListAsync();

        return new BoardResponse(
            projectId,
            access.Version,
            columns.Select(ColumnResponse.From).ToList(),
            tasks.Select(TaskResponse.From).ToList());
    }

    // sem projectId devolve as tasks de todos os projetos que a pessoa vê
    // (busca da página "Meus Projetos")
    public async Task<List<TaskResponse>> GetAllAsync(int userId, int? projectId)
    {
        // confere o acesso: projeto de outra pessoa é 404, não uma lista vazia
        if (projectId is not null) await _db.GetAccessAsync(userId, projectId.Value);

        var tasks = await _db.VisibleTasks(userId).AsNoTracking()
            .Where(t => projectId == null || t.ProjectId == projectId)
            .OrderBy(t => t.ProjectId)
            .ThenBy(t => t.Position)
            .ToListAsync();

        return tasks.Select(TaskResponse.From).ToList();
    }

    // histórico de colunas das tasks (sem projectId = todos os projetos), usado
    // pelas estatísticas: só dos projetos de que a pessoa é dona
    public async Task<List<TaskEventResponse>> GetEventsAsync(int userId, int? projectId)
    {
        var events = _db.TaskEventsOf(userId);

        if (projectId is not null)
        {
            if (!await _db.ProjectsOf(userId).AnyAsync(p => p.Id == projectId))
                throw new NotFoundException("Projeto não encontrado.");
            events = events.Where(e => e.ProjectId == projectId);
        }

        var list = await events.AsNoTracking().OrderBy(e => e.CreatedAt).ThenBy(e => e.Id).ToListAsync();
        return list.Select(TaskEventResponse.From).ToList();
    }

    // ---------- mudar ----------

    // a task nova entra no fim da primeira coluna em que a pessoa pode mexer
    public async Task<BoardEvent> CreateAsync(int userId, CreateTaskRequest request)
    {
        if (TaskRules.Validate(request.Title, request.Priority) is { } error) throw new BadRequestException(error);

        await using var write = await _db.BeginBoardWriteAsync(userId, request.ProjectId);
        write.Access.EnsureCanCreateTasks();

        var columns = await _db.Columns
            .Where(c => c.ProjectId == request.ProjectId)
            .OrderBy(c => c.Position)
            .Select(c => c.Key)
            .ToListAsync();
        if (columns.Count == 0) throw new BadRequestException("O projeto não tem colunas.");

        var column = columns.Find(write.Access.CanEdit)
            ?? throw new ForbiddenException("Você só pode visualizar este projeto.");

        var task = new TaskItem
        {
            ProjectId = request.ProjectId,
            Title = request.Title.Trim(),
            Description = request.Description,
            Priority = request.Priority,
            Status = column,
        };

        var moves = await PlaceAtEndAsync(task);

        _db.Tasks.Add(task);
        await _db.SaveChangesAsync();

        // o id só existe depois de salvar
        _db.TaskEvents.Add(TaskEvent.Created(task));
        var activity = await _activities.RecordAsync(write.Access, ActivityTypes.Created, task);
        await InlineImages.SyncAsync(_db, task, userId);
        await write.CommitAsync();

        _logger.LogInformation("Task {TaskId} criada no projeto {ProjectId}", task.Id, task.ProjectId);
        return await PublishAsync(
            write, BoardEvent.Of(task.ProjectId, write.Version, tasks: [TaskResponse.From(task)], moves: moves), activity);
    }

    // só os campos que vieram no pedido; os outros ficam como estão no banco
    public async Task<BoardEvent> UpdateAsync(int userId, int id, UpdateTaskRequest request)
    {
        if (TaskRules.Validate(request.Title, request.Priority) is { } error) throw new BadRequestException(error);

        await using var write = await BeginTaskWriteAsync(userId, id);
        var task = await FindAsync(id);
        write.Access.EnsureCanEdit(task.Status);

        var title = request.Title?.Trim() ?? task.Title;
        var description = request.Description ?? task.Description;
        var priority = request.Priority ?? task.Priority;

        var textChanged = title != task.Title || description != task.Description;
        var descriptionChanged = description != task.Description;
        var priorityChanged = priority != task.Priority;

        task.Title = title;
        task.Description = description;
        task.Priority = priority;

        var edited = textChanged
            ? await _activities.RecordAsync(write.Access, ActivityTypes.Edited, task)
            : null;
        var prioritized = priorityChanged
            ? await _activities.RecordAsync(write.Access, ActivityTypes.Priority, task, priority: priority)
            : null;

        await _db.SaveChangesAsync();
        if (descriptionChanged) await InlineImages.SyncAsync(_db, task, userId);
        await write.CommitAsync();

        return await PublishAsync(
            write, BoardEvent.Of(task.ProjectId, write.Version, tasks: [TaskResponse.From(task)]), edited, prioritized);
    }

    public async Task<BoardEvent> MoveAsync(int userId, int id, MoveTaskRequest request)
    {
        await using var write = await BeginTaskWriteAsync(userId, id);
        var task = await FindAsync(id);

        var columns = await _db.Columns
            .Where(c => c.ProjectId == task.ProjectId)
            .OrderBy(c => c.Position)
            .ToListAsync();
        var column = columns.Find(c => c.Key == request.Status) ?? throw new BadRequestException("Coluna inválida.");

        // tirar de uma coluna também é mexer nela
        write.Access.EnsureCanEdit(task.Status);
        write.Access.EnsureCanEdit(column.Key);

        var fromStatus = task.Status;
        task.Status = column.Key;

        List<TaskPlace> moves;
        List<ColumnResponse>? changedColumns = null;

        if (request.Append)
        {
            moves = await PlaceAtEndAsync(task);
        }
        else
        {
            // a ordem que as pessoas estão vendo na coluna, sem a task que se move
            var order = await OrderOfAsync(column, exceptTaskId: id);
            moves = Place(task, order, IndexIn(order, request), renumber: column.Sort != ColumnRules.SortManual);

            // escolheu o lugar com a mão: a coluna deixa de ser ordenada por data
            if (column.Sort != ColumnRules.SortManual)
            {
                column.Sort = ColumnRules.SortManual;
                changedColumns = columns.Select(ColumnResponse.From).ToList();
            }
        }

        moves.Add(new TaskPlace(task.Id, task.Status, task.Position));

        ProjectActivity? activity = null;
        if (fromStatus != task.Status)
        {
            _db.TaskEvents.Add(TaskEvent.Moved(task, fromStatus));
            activity = await _activities.RecordAsync(
                write.Access,
                ActivityTypes.Moved,
                task,
                fromColumn: columns.Find(c => c.Key == fromStatus)?.Name ?? fromStatus,
                toColumn: column.Name);
        }

        await write.CommitAsync();

        return await PublishAsync(
            write, BoardEvent.Of(task.ProjectId, write.Version, moves: moves, columns: changedColumns), activity);
    }

    // ---------- posições ----------

    private record Slot(int Id, int Position, DateTime CreatedAt);

    // as tasks da coluna na ordem da tela (a mesma conta do front: board-state.ts)
    private async Task<List<Slot>> OrderOfAsync(BoardColumn column, int exceptTaskId)
    {
        // só o que a ordem precisa: a descrição, que pode ser enorme, nem sai do banco
        var slots = await _db.Tasks
            .Where(t => t.ProjectId == column.ProjectId && t.Status == column.Key && t.Id != exceptTaskId)
            .Select(t => new Slot(t.Id, t.Position, t.CreatedAt))
            .ToListAsync();

        return column.Sort switch
        {
            ColumnRules.SortNewest => [.. slots.OrderByDescending(s => s.CreatedAt).ThenByDescending(s => s.Id)],
            ColumnRules.SortOldest => [.. slots.OrderBy(s => s.CreatedAt).ThenBy(s => s.Id)],
            _ => [.. slots.OrderBy(s => s.Position).ThenBy(s => s.Id)],
        };
    }

    // onde a task entra na lista: antes da de baixo, ou depois da de cima, ou no fim
    private static int IndexIn(List<Slot> order, MoveTaskRequest request)
    {
        if (request.BeforeId is not null)
        {
            var before = order.FindIndex(s => s.Id == request.BeforeId);
            if (before >= 0) return before;
        }

        if (request.AfterId is not null)
        {
            var after = order.FindIndex(s => s.Id == request.AfterId);
            if (after >= 0) return after + 1;
        }

        return order.Count;
    }

    // Dá a posição da task entre as vizinhas. Quase sempre basta mudar ela; se
    // não couber (ou se a coluna estava por data), renumera a coluna e devolve
    // também as outras que mudaram.
    private List<TaskPlace> Place(TaskItem task, List<Slot> order, int index, bool renumber = false)
    {
        if (!renumber)
        {
            int? previous = index > 0 ? order[index - 1].Position : null;
            int? next = index < order.Count ? order[index].Position : null;

            if (TaskRules.PositionBetween(previous, next) is { } position)
            {
                task.Position = position;
                return [];
            }
        }

        var moves = new List<TaskPlace>();
        var final = order.ToList();
        final.Insert(index, new Slot(task.Id, task.Position, task.CreatedAt));

        for (var i = 0; i < final.Count; i++)
        {
            var newPosition = i * TaskRules.PositionStep;

            if (i == index)
            {
                task.Position = newPosition;
            }
            else if (final[i].Position != newPosition)
            {
                SetPosition(final[i].Id, newPosition);
                moves.Add(new TaskPlace(final[i].Id, task.Status, newPosition));
            }
        }

        return moves;
    }

    private async Task<List<TaskPlace>> PlaceAtEndAsync(TaskItem task)
    {
        var last = await _db.Tasks
            .Where(t => t.ProjectId == task.ProjectId && t.Status == task.Status && t.Id != task.Id)
            .MaxAsync(t => (int?)t.Position);

        if (TaskRules.PositionBetween(last, null) is { } position)
        {
            task.Position = position;
            return [];
        }

        // chegou no maior número possível: renumera a coluna
        var column = new BoardColumn { ProjectId = task.ProjectId, Key = task.Status, Sort = ColumnRules.SortManual };
        var order = await OrderOfAsync(column, exceptTaskId: task.Id);
        return Place(task, order, order.Count, renumber: true);
    }

    // UPDATE só da posição, sem buscar a task inteira antes
    private void SetPosition(int taskId, int position)
    {
        var entry = _db.Attach(new TaskItem { Id = taskId, Position = position });
        entry.Property(t => t.Position).IsModified = true;
    }

    // ---------- ajudantes ----------

    // descobre o projeto da task e começa a mudança nele (task de outra pessoa dá 404)
    private async Task<BoardWrite> BeginTaskWriteAsync(int userId, int taskId)
    {
        var projectId = await _db.Tasks.Where(t => t.Id == taskId).Select(t => (int?)t.ProjectId).FirstOrDefaultAsync()
            ?? throw new NotFoundException(TaskNotFound);

        return await _db.BeginBoardWriteAsync(userId, projectId, TaskNotFound);
    }

    // de novo, agora com o quadro travado: a task pode ter acabado de ser apagada
    private async Task<TaskItem> FindAsync(int id) =>
        await _db.Tasks.FirstOrDefaultAsync(t => t.Id == id) ?? throw new NotFoundException(TaskNotFound);

    private async Task<BoardEvent> PublishAsync(
        BoardWrite write, BoardEvent change, params ProjectActivity?[] activities)
    {
        _notifier.BoardChanged(change);
        await _activities.PublishAsync(write.Access, activities);
        return change;
    }
}
