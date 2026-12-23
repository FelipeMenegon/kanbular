using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Realtime;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Kanbular.Api.Services;

// Regras dos projetos e das colunas. Não sabe nada de HTTP: recebe o id de
// quem está logado (userId) e devolve DTOs; quando algo dá errado, lança um
// AppException (Errors/) e o GlobalExceptionHandler monta a resposta.
public class ProjectService
{
    private const string MainColumnsLocked = "As colunas do projeto principal não podem ser alteradas.";

    private readonly AppDbContext _db;
    private readonly IBoardNotifier _notifier;
    private readonly ILogger<ProjectService> _logger;

    public ProjectService(AppDbContext db, IBoardNotifier notifier, ILogger<ProjectService> logger)
    {
        _db = db;
        _notifier = notifier;
        _logger = logger;
    }

    // os meus e os compartilhados comigo: o principal vem primeiro; os outros,
    // do mais novo pro mais antigo
    public async Task<List<ProjectResponse>> GetAllAsync(int userId)
    {
        await EnsureMainProjectAsync(userId);
        return await BuildAsync(userId, _db.VisibleProjects(userId));
    }

    // Monta a resposta de vários projetos com um número fixo de consultas (não
    // uma por projeto), já do ponto de vista de quem pediu.
    private async Task<List<ProjectResponse>> BuildAsync(int userId, IQueryable<Project> query)
    {
        var projects = await query.AsNoTracking()
            .Include(p => p.Columns.OrderBy(c => c.Position))
            .OrderByDescending(p => p.IsMain)
            .ThenByDescending(p => p.CreatedAt)
            .ToListAsync();

        var ids = projects.Select(p => p.Id).ToList();
        var owners = projects.Select(p => p.OwnerId).Distinct().ToList();

        var members = (await _db.ProjectMembers.AsNoTracking()
                .Where(m => ids.Contains(m.ProjectId))
                .OrderBy(m => m.AddedAt)
                .ToListAsync())
            .ToLookup(m => m.ProjectId);

        var blocked = (await _db.MemberBlockedColumns.AsNoTracking()
                .Where(b => _db.ProjectMembers.Any(m => m.Id == b.ProjectMemberId && ids.Contains(m.ProjectId)))
                .ToListAsync())
            .ToLookup(b => b.ProjectMemberId, b => b.ColumnId);

        var invites = (await _db.ProjectInvites.AsNoTracking()
                .Where(i => ids.Contains(i.ProjectId))
                .OrderBy(i => i.CreatedAt)
                .ToListAsync())
            .ToLookup(i => i.ProjectId);

        var users = await _db.Users
            .Where(u => owners.Contains(u.Id)
                || _db.ProjectMembers.Any(m => m.UserId == u.Id && ids.Contains(m.ProjectId))
                || _db.ProjectInvites.Any(i => i.InviteeId == u.Id && ids.Contains(i.ProjectId)))
            .ToPublicPeopleAsync();

        return projects.Select(project =>
        {
            var me = members[project.Id].FirstOrDefault(m => m.UserId == userId);
            var isOwner = project.OwnerId == userId;
            var isAdmin = isOwner || me is { IsAdmin: true };
            var canInvite = !project.IsMain && (isOwner || me is { IsAdmin: true, CanInvite: true });

            var owner = users[project.OwnerId];
            var people = new List<ProjectPersonResponse>
            {
                new(project.OwnerId, owner.Name, owner.Avatar, ProjectRoles.Owner, project.CreatedAt, CanInvite: true, []),
            };
            people.AddRange(members[project.Id].Select(m => new ProjectPersonResponse(
                m.UserId,
                users[m.UserId].Name,
                users[m.UserId].Avatar,
                m.IsAdmin ? ProjectRoles.Admin : ProjectRoles.Member,
                m.AddedAt,
                CanInvite: isAdmin && m.CanInvite,
                BlockedColumnIds: isAdmin ? blocked[m.Id].ToList() : [])));

            return new ProjectResponse(
                project.Id,
                project.Name,
                project.Color,
                project.Style,
                isOwner ? project.Favorite : me!.Favorite,
                project.CreatedAt,
                project.IsMain,
                project.FromTemplate,
                project.TasksLocked,
                project.Columns.Select(ColumnResponse.From).ToList(),
                Role: isOwner ? ProjectRoles.Owner : isAdmin ? ProjectRoles.Admin : ProjectRoles.Member,
                canInvite,
                BlockedColumnIds: me is { IsAdmin: false } ? blocked[me.Id].ToList() : [],
                people,
                Invites: canInvite
                    ? invites[project.Id]
                        .Select(i => new PendingInviteResponse(
                            i.Id, i.InviteeId, users[i.InviteeId].Name, users[i.InviteeId].Avatar, i.CreatedAt))
                        .ToList()
                    : []);
        }).ToList();
    }

    private async Task<ProjectResponse> BuildOneAsync(int userId, int projectId) =>
        (await BuildAsync(userId, _db.Projects.Where(p => p.Id == projectId))).Single();

    // começa com as 4 colunas padrão
    public async Task<ProjectResponse> CreateAsync(int userId, CreateProjectRequest request)
    {
        if (ProjectRules.Validate(request.Name, request.Color, request.Style) is { } error)
            throw new BadRequestException(error);

        var project = new Project
        {
            OwnerId = userId,
            Name = request.Name.Trim(),
            Color = request.Color,
            Style = request.Style,
            Columns = ColumnRules.CreateDefaults(),
        };

        await using (var transaction = await _db.Database.BeginTransactionAsync())
        {
            await EnsureCanAddProjectAsync(userId);
            _db.Projects.Add(project);
            await _db.SaveChangesAsync();
            await transaction.CommitAsync();
        }

        _logger.LogInformation("Projeto {ProjectId} criado pelo usuário {UserId}", project.Id, userId);
        return await BuildOneAsync(userId, project.Id);
    }

    // A cópia de um template do Marketplace: um projeto comum, sem ligação com o
    // original. Ou entra tudo (colunas, tarefas e histórico), ou nada.
    // template: precisa vir com as colunas e as tarefas carregadas.
    public async Task<ProjectResponse> CreateFromTemplateAsync(int userId, Template template, bool tasksLocked)
    {
        await using var transaction = await _db.Database.BeginTransactionAsync();
        await EnsureCanAddProjectAsync(userId);

        var columns = template.Columns.OrderBy(c => c.Position).ToList();
        var project = new Project
        {
            OwnerId = userId,
            Name = template.Title,
            Color = template.Color,
            Style = template.Style,
            FromTemplate = true,
            TasksLocked = tasksLocked,
            // "manual": por data, as tarefas (criadas todas agora) sairiam da
            // ordem que o criador montou
            Columns = columns.Select((c, i) => new BoardColumn
            {
                Key = c.Key, Name = c.Name, Position = i, Sort = ColumnRules.SortManual,
            }).ToList(),
        };
        _db.Projects.Add(project);
        await _db.SaveChangesAsync();

        var tasks = columns
            .SelectMany(c => c.Tasks.OrderBy(t => t.Position).Select((t, i) =>
            {
                var task = new TaskItem
                {
                    ProjectId = project.Id,
                    Priority = t.Priority,
                    Status = c.Key,
                    Position = i * TaskRules.PositionStep,
                };
                task.SetText(t.Title, t.Description);
                return task;
            }))
            .ToList();
        _db.Tasks.AddRange(tasks);
        await _db.SaveChangesAsync();

        // os ids só existem depois de salvar
        _db.TaskEvents.AddRange(tasks.Select(TaskEvent.Created));
        await _db.SaveChangesAsync();
        await transaction.CommitAsync();

        _logger.LogInformation(
            "Projeto {ProjectId} criado do template {TemplateId} pelo usuário {UserId}", project.Id, template.Id, userId);
        return await BuildOneAsync(userId, project.Id);
    }

    public async Task<ProjectResponse> UpdateAsync(int userId, int id, UpdateProjectRequest request)
    {
        var access = await _db.GetAccessAsync(userId, id);
        access.EnsureOwner();

        if (ProjectRules.Validate(request.Name, request.Color, request.Style) is { } error)
            throw new BadRequestException(error);

        var project = await _db.Projects.FirstAsync(p => p.Id == id);
        project.Name = request.Name.Trim();
        project.Color = request.Color;
        project.Style = request.Style;
        project.Favorite = request.Favorite;

        await _db.SaveChangesAsync();
        _notifier.ProjectsChanged(access.OtherPeople);

        return await BuildOneAsync(userId, id);
    }

    // o dono da cópia de um template destrava ela. Não dá pra travar de novo
    public async Task UnlockAsync(int userId, int id)
    {
        var access = await _db.GetAccessAsync(userId, id);
        access.EnsureOwner();

        await _db.Projects.Where(p => p.Id == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.TasksLocked, false));
        _notifier.ProjectsChanged(access.PeopleIds);

        _logger.LogInformation("Projeto {ProjectId} destravado pelo usuário {UserId}", id, userId);
    }

    // passa o projeto pra alguém que já participa. Quem era o dono fica como admin
    public async Task TransferAsync(int userId, int id, int newOwnerId)
    {
        await using var transaction = await _db.Database.BeginTransactionAsync();
        await _db.LockProjectAsync(id);
        var access = await _db.GetAccessAsync(userId, id);

        // clique duplo: o primeiro já passou o projeto pra essa pessoa
        if (!access.IsOwner && access.OwnerId == newOwnerId) return;
        access.EnsureOwner();
        if (access.IsMain) throw new BadRequestException("O projeto principal é pessoal e não pode ser passado.");

        var heir = await _db.ProjectMembers.FirstOrDefaultAsync(m => m.ProjectId == id && m.UserId == newOwnerId)
            ?? throw new NotFoundException("Essa pessoa não está no projeto.");
        var project = await _db.Projects.FirstAsync(p => p.Id == id);

        _db.ProjectMembers.Add(new ProjectMember
        {
            ProjectId = id, UserId = userId, IsAdmin = true, CanInvite = true, Favorite = project.Favorite,
        });
        _db.HandOver(project, heir);
        await _db.SaveChangesAsync();
        await transaction.CommitAsync();
        _notifier.ProjectsChanged(access.PeopleIds);

        _logger.LogInformation(
            "Projeto {ProjectId} passou do usuário {UserId} para {NewOwnerId}", id, userId, newOwnerId);
    }

    // o favorito é de cada um: o dono guarda no projeto, o membro na linha dele
    public async Task SetFavoriteAsync(int userId, int id, bool favorite)
    {
        var access = await _db.GetAccessAsync(userId, id);

        if (access.IsOwner)
            await _db.Projects.Where(p => p.Id == id)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Favorite, favorite));
        else
            await _db.ProjectMembers.Where(m => m.ProjectId == id && m.UserId == userId)
                .ExecuteUpdateAsync(s => s.SetProperty(m => m.Favorite, favorite));
    }

    // o banco apaga as colunas, tasks e anexos em cascata
    public async Task DeleteAsync(int userId, int id)
    {
        var access = await _db.GetAccessAsync(userId, id);
        access.EnsureOwner();
        if (access.IsMain) throw new BadRequestException("O projeto principal não pode ser excluído.");

        var invited = await _db.ProjectInvites.Where(i => i.ProjectId == id).Select(i => i.InviteeId).ToListAsync();
        await _db.Projects.Where(p => p.Id == id).ExecuteDeleteAsync();

        _notifier.RemovedFromProject(id, access.PeopleIds);
        invited.ForEach(_notifier.InvitesChanged);

        _logger.LogInformation("Projeto {ProjectId} excluído pelo usuário {UserId}", id, userId);
    }

    // ---------- colunas (só o dono e os admins) ----------

    // a coluna nova entra no fim, à direita
    public async Task<BoardEvent> CreateColumnAsync(int userId, int projectId, CreateColumnRequest request)
    {
        await using var write = await BeginColumnWriteAsync(userId, projectId);
        var columns = await ColumnsOfAsync(projectId);

        if (ColumnRules.Validate(request.Name, request.Color) is { } error) throw new BadRequestException(error);
        if (columns.Count >= ColumnRules.MaxColumns)
            throw new BadRequestException($"Um projeto pode ter até {ColumnRules.MaxColumns} colunas.");

        var column = new BoardColumn
        {
            ProjectId = projectId,
            Key = ColumnRules.NewKey(),
            Name = request.Name.Trim(),
            Color = request.Color,
            Position = columns.Count == 0 ? 0 : columns.Max(c => c.Position) + 1,
        };

        _db.Columns.Add(column);
        columns.Add(column);
        await write.CommitAsync();

        return PublishColumns(write, columns);
    }

    // renomear ou trocar a cor
    public async Task<BoardEvent> UpdateColumnAsync(int userId, int projectId, int columnId, UpdateColumnRequest request)
    {
        await using var write = await BeginColumnWriteAsync(userId, projectId);
        var columns = await ColumnsOfAsync(projectId);
        var column = Find(columns, columnId);

        if (ColumnRules.Validate(request.Name, request.Color) is { } error) throw new BadRequestException(error);

        column.Name = request.Name.Trim();
        column.Color = request.Color;
        await write.CommitAsync();

        return PublishColumns(write, columns);
    }

    // as colunas na ordem nova, da esquerda pra direita
    public async Task<BoardEvent> ReorderColumnsAsync(int userId, int projectId, List<int> columnIds)
    {
        await using var write = await BeginColumnWriteAsync(userId, projectId);
        var columns = await ColumnsOfAsync(projectId);

        // precisa ser exatamente as mesmas colunas: alguém pode ter criado ou excluído uma agora
        if (columnIds is null || !columnIds.Order().SequenceEqual(columns.Select(c => c.Id).Order()))
            throw new ConflictException("As colunas mudaram nesse meio tempo. Tente de novo.");

        columns = columnIds.Select(id => Find(columns, id)).ToList();
        for (var i = 0; i < columns.Count; i++) columns[i].Position = i;
        await write.CommitAsync();

        return PublishColumns(write, columns);
    }

    // a ordem em que as tasks aparecem, igual pra todos. Quem mexe na coluna pode
    // trocar, inclusive no projeto principal: não muda a coluna em si
    public async Task<BoardEvent> SortColumnAsync(int userId, int projectId, int columnId, string sort)
    {
        if (!ColumnRules.Sorts.Contains(sort)) throw new BadRequestException("Ordenação inválida.");

        await using var write = await _db.BeginBoardWriteAsync(userId, projectId);
        var columns = await ColumnsOfAsync(projectId);
        var column = Find(columns, columnId);
        write.Access.EnsureCanEdit(column.Key);

        column.Sort = sort;
        await write.CommitAsync();

        // não avisa quem está fora do quadro: a ordem só aparece dentro dele
        var change = BoardEvent.Of(projectId, write.Version, columns: columns.Select(ColumnResponse.From).ToList());
        _notifier.BoardChanged(change);
        return change;
    }

    // com moveTo, as tasks da coluna vão pro fim da coluna escolhida;
    // sem moveTo, as tasks da coluna são apagadas junto (com anexos e histórico)
    public async Task<BoardEvent> DeleteColumnAsync(int userId, int projectId, int columnId, string? moveTo)
    {
        await using var write = await BeginColumnWriteAsync(userId, projectId);
        var columns = await ColumnsOfAsync(projectId);
        var column = Find(columns, columnId);
        if (columns.Count == 1) throw new BadRequestException("O projeto precisa ter pelo menos uma coluna.");

        var tasks = await _db.Tasks
            .Where(t => t.ProjectId == projectId && t.Status == column.Key)
            .OrderBy(t => t.Position)
            .ToListAsync();

        if (moveTo is not null)
        {
            if (moveTo == column.Key || columns.All(c => c.Key != moveTo))
                throw new BadRequestException("Coluna de destino inválida.");

            var last = await _db.Tasks
                .Where(t => t.ProjectId == projectId && t.Status == moveTo)
                .MaxAsync(t => (int?)t.Position);
            foreach (var task in tasks)
            {
                task.Status = moveTo;
                task.Position = TaskRules.PositionBetween(last, null) ?? int.MaxValue;
                last = task.Position;
                _db.TaskEvents.Add(TaskEvent.Moved(task, column.Key));
            }
        }
        else
        {
            _db.Tasks.RemoveRange(tasks);
        }

        _db.Columns.Remove(column);
        columns.Remove(column);
        await write.CommitAsync();

        _logger.LogInformation(
            "Coluna {ColumnId} do projeto {ProjectId} excluída ({TaskCount} tasks {Destino})",
            columnId, projectId, tasks.Count, moveTo is null ? "apagadas" : $"movidas pra {moveTo}");

        return PublishColumns(
            write,
            columns,
            moves: moveTo is null ? null : tasks.Select(t => new TaskPlace(t.Id, t.Status, t.Position)).ToList(),
            removed: moveTo is null ? tasks.Select(t => t.Id).ToList() : null);
    }

    // o principal e as cópias travadas não deixam mexer nas colunas
    private async Task<BoardWrite> BeginColumnWriteAsync(int userId, int projectId)
    {
        var write = await _db.BeginBoardWriteAsync(userId, projectId);
        try
        {
            write.Access.EnsureAdmin();
            if (write.Access.IsMain) throw new BadRequestException(MainColumnsLocked);
            write.Access.EnsureCanEditColumns();
            return write;
        }
        catch
        {
            await write.DisposeAsync();
            throw;
        }
    }

    private Task<List<BoardColumn>> ColumnsOfAsync(int projectId) =>
        _db.Columns.Where(c => c.ProjectId == projectId).OrderBy(c => c.Position).ToListAsync();

    private static BoardColumn Find(List<BoardColumn> columns, int columnId) =>
        columns.Find(c => c.Id == columnId) ?? throw new NotFoundException("Coluna não encontrada.");

    // avisa quem está no quadro e também a lista de projetos dos outros (o menu
    // e a janela de permissões mostram as colunas)
    private BoardEvent PublishColumns(
        BoardWrite write, List<BoardColumn> columns, List<TaskPlace>? moves = null, List<int>? removed = null)
    {
        var change = BoardEvent.Of(
            write.Access.ProjectId,
            write.Version,
            moves: moves,
            removed: removed,
            columns: columns.Select(ColumnResponse.From).ToList());

        _notifier.BoardChanged(change);
        _notifier.ProjectsChanged(write.Access.OtherPeople);
        return change;
    }

    // ---------- pessoas do projeto ----------
    //
    // Quem entra é pelo convite (ver ProjectInviteService). Aqui, quem cuida das
    // pessoas é o dono e os admins; pra qualquer outra o projeto dá 404. Só o dono dá ou tira admin, e só ele muda ou remove
    // um admin: assim ninguém toma o projeto dele. memberId = Users.Id da pessoa.

    // troca as permissões da pessoa: se é admin (e se pode convidar) e em quais
    // colunas não pode mexer
    public async Task SetMemberPermissionsAsync(
        int userId, int projectId, int memberId, MemberPermissionsRequest request)
    {
        await using var transaction = await _db.Database.BeginTransactionAsync();
        await _db.LockProjectAsync(projectId);
        var (project, member) = await FindManagedMemberAsync(userId, projectId, memberId);
        if (request.IsAdmin && project.OwnerId != userId)
            throw new BadRequestException("Só o dono do projeto pode dar admin.");

        member.IsAdmin = request.IsAdmin;
        member.CanInvite = request.IsAdmin && request.CanInvite;

        // admin mexe em todas as colunas
        var blocked = request.IsAdmin ? [] : (request.BlockedColumnIds ?? []).Distinct().ToList();
        if (blocked.Any(id => project.Columns.All(c => c.Id != id)))
            throw new BadRequestException("Coluna inválida.");

        var current = await _db.MemberBlockedColumns.Where(b => b.ProjectMemberId == member.Id).ToListAsync();
        _db.MemberBlockedColumns.RemoveRange(current.Where(b => !blocked.Contains(b.ColumnId)));
        _db.MemberBlockedColumns.AddRange(blocked
            .Where(id => current.All(b => b.ColumnId != id))
            .Select(id => new MemberBlockedColumn { ProjectMemberId = member.Id, ColumnId = id }));
        await _db.SaveChangesAsync();

        // não convida mais: os convites que mandou e ninguém respondeu perdem a validade
        var uninvited = member.CanInvite ? [] : await CancelInvitesFromAsync(projectId, memberId);
        var people = await PeopleOfAsync(project);
        await transaction.CommitAsync();

        uninvited.ForEach(_notifier.InvitesChanged);
        _notifier.ProjectsChanged(people);

        _logger.LogInformation(
            "Permissões do usuário {MemberId} no projeto {ProjectId}: admin {IsAdmin}, {BlockedCount} colunas bloqueadas",
            memberId, projectId, member.IsAdmin, blocked.Count);
    }

    // tira a pessoa do projeto; a colaboração entre os dois continua
    public async Task RemoveMemberAsync(int userId, int projectId, int memberId)
    {
        await using var transaction = await _db.Database.BeginTransactionAsync();
        await _db.LockProjectAsync(projectId);
        var (project, member) = await FindManagedMemberAsync(userId, projectId, memberId);
        await RemoveAsync(project, member, transaction);

        _logger.LogInformation("Usuário {MemberId} removido do projeto {ProjectId}", memberId, projectId);
    }

    // a própria pessoa sai do projeto. O dono não sai: ele pode excluir o projeto
    public async Task LeaveAsync(int userId, int projectId)
    {
        await using var transaction = await _db.Database.BeginTransactionAsync();
        await _db.LockProjectAsync(projectId);
        var access = await _db.GetAccessAsync(userId, projectId);
        if (access.IsOwner) throw new BadRequestException("O dono não pode sair do próprio projeto.");

        var project = await _db.Projects.FirstAsync(p => p.Id == projectId);
        var member = await _db.ProjectMembers.FirstAsync(m => m.ProjectId == projectId && m.UserId == userId);
        await RemoveAsync(project, member, transaction);

        _logger.LogInformation("Usuário {UserId} saiu do projeto {ProjectId}", userId, projectId);
    }

    // termina a transação de quem chama: os avisos só podem sair depois do commit
    private async Task RemoveAsync(Project project, ProjectMember member, IDbContextTransaction transaction)
    {
        _db.ProjectMembers.Remove(member);
        await _db.SaveChangesAsync();
        var uninvited = await CancelInvitesFromAsync(project.Id, member.UserId);

        // as tarefas dela ficam sem responsável (o quadro já não mostra quem saiu)
        await _db.Tasks
            .Where(t => t.ProjectId == project.Id && t.AssigneeId == member.UserId)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.AssigneeId, (int?)null));

        var people = await PeopleOfAsync(project);
        await transaction.CommitAsync();

        uninvited.ForEach(_notifier.InvitesChanged);
        _notifier.RemovedFromProject(project.Id, [member.UserId]);
        _notifier.ProjectsChanged(people);
    }

    // devolve quem tinha sido convidado, pra avisar depois do commit
    private async Task<List<int>> CancelInvitesFromAsync(int projectId, int inviterId)
    {
        var invites = _db.ProjectInvites.Where(i => i.ProjectId == projectId && i.InviterId == inviterId);
        var invited = await invites.Select(i => i.InviteeId).ToListAsync();
        if (invited.Count > 0) await invites.ExecuteDeleteAsync();
        return invited;
    }

    // todos que participam agora, com o dono
    private async Task<List<int>> PeopleOfAsync(Project project) =>
        [project.OwnerId, .. await _db.ProjectMembers
            .Where(m => m.ProjectId == project.Id)
            .Select(m => m.UserId)
            .ToListAsync()];

    // ---------- ajudantes ----------

    // precisa de uma transação aberta (ver PersonLock)
    private async Task EnsureCanAddProjectAsync(int userId)
    {
        await _db.LockPersonAsync(userId);
        if (await _db.ProjectsOf(userId).CountAsync() >= ProjectRules.MaxPerPerson)
            throw new BadRequestException($"Você pode ter até {ProjectRules.MaxPerPerson} projetos.");
    }

    // o projeto e a pessoa, se o usuário puder cuidar dela
    private async Task<(Project Project, ProjectMember Member)> FindManagedMemberAsync(
        int userId, int projectId, int memberId)
    {
        var project = await _db.Projects
            .Include(p => p.Columns)
            .FirstOrDefaultAsync(p => p.Id == projectId
                && (p.OwnerId == userId
                    || _db.ProjectMembers.Any(m => m.ProjectId == projectId && m.UserId == userId && m.IsAdmin)))
            ?? throw new NotFoundException("Projeto não encontrado.");

        var member = await _db.ProjectMembers
            .FirstOrDefaultAsync(m => m.ProjectId == projectId && m.UserId == memberId)
            ?? throw new NotFoundException("Essa pessoa não está no projeto.");

        if (member.IsAdmin && project.OwnerId != userId)
            throw new BadRequestException("Só o dono do projeto pode mudar ou remover um admin.");

        return (project, member);
    }

    // cada usuário sempre tem um projeto principal: se ainda não tem, cria
    private async Task EnsureMainProjectAsync(int userId)
    {
        if (await _db.ProjectsOf(userId).AnyAsync(p => p.IsMain)) return;

        _db.Projects.Add(new Project
        {
            OwnerId = userId,
            Name = "Principal",
            Color = "purple",
            Style = "gradient",
            IsMain = true,
            // já vem nos favoritos, pra ficar sempre à mão no menu
            Favorite = true,
            Columns = ColumnRules.CreateDefaults(),
        });

        try
        {
            await _db.SaveChangesAsync();
            _logger.LogInformation("Projeto principal criado para o usuário {UserId}", userId);
        }
        catch (DbUpdateException)
        {
            // duas requisições ao mesmo tempo: a outra já criou (índice único em OwnerId + IsMain)
            _db.ChangeTracker.Clear();
        }
    }
}
