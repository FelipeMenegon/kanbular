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
    private static string TaskNotFound => T("Task não encontrada.");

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
            .Select(TaskResponse.Projection)
            .ToListAsync();

        return new BoardResponse(projectId, access.Version, columns.Select(ColumnResponse.From).ToList(), tasks);
    }

    // a busca de "Meus Projetos": em todos os projetos que a pessoa vê, as mais
    // novas primeiro. Quem procura é o banco: antes, o navegador baixava tudo.
    public async Task<TaskSearchResponse> SearchAsync(int userId, string? search)
    {
        var term = TemplateRules.Normalize(search);
        if (term.Length == 0) return new TaskSearchResponse(0, []);

        var matches = _db.VisibleTasks(userId).AsNoTracking().Where(t => t.SearchText.Contains(term));
        return new TaskSearchResponse(
            await matches.CountAsync(),
            await matches
                .OrderByDescending(t => t.Id)
                .Take(TaskRules.SearchLimit)
                .Select(TaskResponse.Projection)
                .ToListAsync());
    }

    // as tasks e o histórico de colunas delas (sem projectId = todos os projetos)
    public async Task<StatsResponse> GetStatsAsync(int userId, int? projectId)
    {
        // confere o acesso: projeto de outra pessoa é 404, não uma lista vazia
        if (projectId is not null) await _db.GetAccessAsync(userId, projectId.Value);

        return new StatsResponse(
            await _db.VisibleTasks(userId)
                .Where(t => projectId == null || t.ProjectId == projectId)
                .OrderBy(t => t.Id)
                .Select(t => new StatsTask(t.Id, t.ProjectId, t.Title, t.Priority, t.Status, t.CreatedAt))
                .ToListAsync(),
            await _db.VisibleTaskEvents(userId)
                .Where(e => projectId == null || e.ProjectId == projectId)
                .OrderBy(e => e.CreatedAt).ThenBy(e => e.Id)
                .Select(e => new TaskEventResponse(e.Id, e.TaskId, e.ProjectId, e.FromStatus, e.ToStatus, e.CreatedAt))
                .ToListAsync());
    }

    // ---------- mudar ----------

    // a task nova entra no fim da primeira coluna em que a pessoa pode mexer
    public async Task<BoardEvent> CreateAsync(int userId, CreateTaskRequest request)
    {
        // "" e não null: aqui o título e a prioridade são obrigatórios
        if (TaskRules.Validate(request.Title ?? "", request.Priority ?? "", request.Description) is { } error)
            throw new BadRequestException(error);

        await using var write = await _db.BeginBoardWriteAsync(userId, request.ProjectId);
        write.Access.EnsureCanCreateTasks();
        EnsureInProject(write.Access, request.AssigneeId);
        if (await _db.Tasks.CountAsync(t => t.ProjectId == request.ProjectId) >= TaskRules.MaxTasksPerProject)
            throw new BadRequestException(T($"Um projeto pode ter até {TaskRules.MaxTasksPerProject} tarefas."));

        var columns = await _db.Columns
            .Where(c => c.ProjectId == request.ProjectId)
            .OrderBy(c => c.Position)
            .Select(c => c.Key)
            .ToListAsync();
        if (columns.Count == 0) throw new BadRequestException(T("O projeto não tem colunas."));

        var column = columns.Find(write.Access.CanEdit)
            ?? throw new ForbiddenException(T("Você só pode visualizar este projeto."));

        var task = new TaskItem
        {
            ProjectId = request.ProjectId,
            Priority = request.Priority!,
            Status = column,
            AssigneeId = request.AssigneeId,
        };
        task.SetText(request.Title!.Trim(), request.Description ?? "");

        var moves = await PlaceAtEndAsync(task);

        _db.Tasks.Add(task);
        await _db.SaveChangesAsync();

        // o id só existe depois de salvar
        _db.TaskEvents.Add(TaskEvent.Created(task));
        var created = await _activities.RecordAsync(write.Access, ActivityTypes.Created, task);
        var assigned = await RecordAssignedAsync(write.Access, task);
        await InlineImages.SyncAsync(_db, task, userId);
        await write.CommitAsync();

        _logger.LogInformation("Task {TaskId} criada no projeto {ProjectId}", task.Id, task.ProjectId);
        return await PublishAsync(
            write, BoardEvent.Of(task.ProjectId, write.Version, tasks: [TaskResponse.From(task)], moves: moves),
            created, assigned);
    }

    // só os campos que vieram no pedido; os outros ficam como estão no banco
    public async Task<BoardEvent> UpdateAsync(int userId, int id, UpdateTaskRequest request)
    {
        if (TaskRules.Validate(
                request.Title, request.Priority, request.Description, request.Labels, request.Checklist) is { } error)
            throw new BadRequestException(error);

        await using var write = await _db.BeginTaskWriteAsync(userId, id, TaskNotFound);
        var task = await FindAsync(id);
        write.Access.EnsureCanEdit(task.Status);

        var assigneeId = request.AssigneeId is null ? task.AssigneeId
            : request.AssigneeId == 0 ? null
            : request.AssigneeId;
        if (assigneeId != task.AssigneeId) EnsureInProject(write.Access, assigneeId);

        var title = request.Title?.Trim() ?? task.Title;
        var description = request.Description ?? task.Description;
        var priority = request.Priority ?? task.Priority;

        var labels = request.Labels is null ? task.Labels : TaskRules.CleanLabels(request.Labels);
        var checklist = request.Checklist is null ? task.Checklist : TaskRules.CleanChecklist(request.Checklist);

        var descriptionChanged = description != task.Description;
        var contentChanged = title != task.Title || descriptionChanged
            || !labels.SequenceEqual(task.Labels) || !checklist.SequenceEqual(task.Checklist);
        var priorityChanged = priority != task.Priority;
        var assigneeChanged = assigneeId != task.AssigneeId;

        task.SetText(title, description);
        task.Priority = priority;
        task.AssigneeId = assigneeId;
        task.Labels = labels;
        task.Checklist = checklist;

        var edited = contentChanged
            ? await _activities.RecordAsync(write.Access, ActivityTypes.Edited, task)
            : null;
        var prioritized = priorityChanged
            ? await _activities.RecordAsync(write.Access, ActivityTypes.Priority, task, priority: priority)
            : null;
        var assigned = assigneeChanged ? await RecordAssignedAsync(write.Access, task) : null;

        await _db.SaveChangesAsync();
        if (descriptionChanged) await InlineImages.SyncAsync(_db, task, userId);
        await write.CommitAsync();

        return await PublishAsync(
            write,
            BoardEvent.Of(task.ProjectId, write.Version, tasks: [TaskResponse.From(task)]),
            edited, prioritized, assigned);
    }

    // o banco apaga os anexos, os comentários e o histórico em cascata
    public async Task<BoardEvent> DeleteAsync(int userId, int id)
    {
        await using var write = await _db.BeginTaskWriteAsync(userId, id, TaskNotFound);
        write.Access.EnsureCanDeleteTasks();
        var task = await FindAsync(id);
        write.Access.EnsureCanEdit(task.Status);

        _db.Tasks.Remove(task);
        var activity = await _activities.RecordAsync(write.Access, ActivityTypes.Deleted, task);
        await write.CommitAsync();

        _logger.LogInformation("Task {TaskId} excluída pelo usuário {UserId}", id, userId);
        return await PublishAsync(write, BoardEvent.Of(task.ProjectId, write.Version, removed: [id]), activity);
    }

    public async Task<BoardEvent> MoveAsync(int userId, int id, MoveTaskRequest request)
    {
        await using var write = await _db.BeginTaskWriteAsync(userId, id, TaskNotFound);
        var task = await FindAsync(id);

        var columns = await _db.Columns
            .Where(c => c.ProjectId == task.ProjectId)
            .OrderBy(c => c.Position)
            .ToListAsync();
        var column = columns.Find(c => c.Key == request.Status) ?? throw new BadRequestException(T("Coluna inválida."));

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

    // só dá pra passar a tarefa pra quem está no projeto
    private static void EnsureInProject(ProjectAccess access, int? personId)
    {
        if (personId is { } id && !access.PeopleIds.Contains(id))
            throw new BadRequestException(T("Essa pessoa não está no projeto."));
    }

    // dar a tarefa pra alguém vira notificação; pegar pra si, ou deixar sem ninguém, não
    private async Task<ProjectActivity?> RecordAssignedAsync(ProjectAccess access, TaskItem task)
    {
        if (task.AssigneeId is not { } personId || personId == access.UserId) return null;

        var name = (await _db.Users.Where(u => u.Id == personId).ToPublicPeopleAsync())[personId].Name;
        return await _activities.RecordAsync(
            access, ActivityTypes.Assigned, task, toColumn: TextRules.Cut(name, ActivityRules.NameMaxLength));
    }

    // com o quadro travado: a task pode ter acabado de ser apagada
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
