using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Regras dos projetos e das colunas. Não sabe nada de HTTP: recebe o id de
// quem está logado (userId) e devolve DTOs; quando algo dá errado, lança um
// AppException (Errors/) e o GlobalExceptionHandler monta a resposta.
public class ProjectService
{
    private const string MainColumnsLocked = "As colunas do projeto principal não podem ser alteradas.";

    private readonly AppDbContext _db;
    private readonly ILogger<ProjectService> _logger;

    public ProjectService(AppDbContext db, ILogger<ProjectService> logger)
    {
        _db = db;
        _logger = logger;
    }

    // o principal vem primeiro; os outros, do mais novo pro mais antigo
    public async Task<List<ProjectResponse>> GetAllAsync(int userId)
    {
        await EnsureMainProjectAsync(userId);

        var projects = await _db.ProjectsOf(userId)
            .Include(p => p.Columns.OrderBy(c => c.Position))
            .OrderByDescending(p => p.IsMain)
            .ThenByDescending(p => p.CreatedAt)
            .ToListAsync();

        return projects.Select(ProjectResponse.From).ToList();
    }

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

        _db.Projects.Add(project);
        await _db.SaveChangesAsync();

        _logger.LogInformation("Projeto {ProjectId} criado pelo usuário {UserId}", project.Id, userId);
        return ProjectResponse.From(project);
    }

    public async Task<ProjectResponse> UpdateAsync(int userId, int id, UpdateProjectRequest request)
    {
        var project = await FindProjectAsync(userId, id);

        if (ProjectRules.Validate(request.Name, request.Color, request.Style) is { } error)
            throw new BadRequestException(error);

        project.Name = request.Name.Trim();
        project.Color = request.Color;
        project.Style = request.Style;
        project.Favorite = request.Favorite;

        await _db.SaveChangesAsync();

        return ProjectResponse.From(project);
    }

    // o banco apaga as colunas, tasks e anexos em cascata
    public async Task DeleteAsync(int userId, int id)
    {
        var project = await FindProjectAsync(userId, id);
        if (project.IsMain) throw new BadRequestException("O projeto principal não pode ser excluído.");

        await _db.Projects.Where(p => p.Id == id).ExecuteDeleteAsync();

        _logger.LogInformation("Projeto {ProjectId} excluído pelo usuário {UserId}", id, userId);
    }

    // ---------- colunas ----------

    // a coluna nova entra no fim, à direita
    public async Task<ColumnResponse> CreateColumnAsync(int userId, int projectId, CreateColumnRequest request)
    {
        var project = await FindProjectAsync(userId, projectId);
        if (project.IsMain) throw new BadRequestException(MainColumnsLocked);

        if (ColumnRules.Validate(request.Name, request.Color) is { } error) throw new BadRequestException(error);
        if (project.Columns.Count >= ColumnRules.MaxColumns)
            throw new BadRequestException($"Um projeto pode ter até {ColumnRules.MaxColumns} colunas.");

        var column = new BoardColumn
        {
            ProjectId = projectId,
            Key = ColumnRules.NewKey(),
            Name = request.Name.Trim(),
            Color = request.Color,
            Position = project.Columns.Count == 0 ? 0 : project.Columns.Max(c => c.Position) + 1,
        };

        _db.Columns.Add(column);
        await _db.SaveChangesAsync();

        return ColumnResponse.From(column);
    }

    // renomear ou trocar a cor
    public async Task<ColumnResponse> UpdateColumnAsync(int userId, int projectId, int columnId, UpdateColumnRequest request)
    {
        var (project, column) = await FindColumnAsync(userId, projectId, columnId);
        if (project.IsMain) throw new BadRequestException(MainColumnsLocked);

        if (ColumnRules.Validate(request.Name, request.Color) is { } error) throw new BadRequestException(error);

        column.Name = request.Name.Trim();
        column.Color = request.Color;
        await _db.SaveChangesAsync();

        return ColumnResponse.From(column);
    }

    // com moveTo, as tasks da coluna vão pro fim da coluna escolhida;
    // sem moveTo, as tasks da coluna são apagadas junto (com anexos e histórico)
    public async Task DeleteColumnAsync(int userId, int projectId, int columnId, string? moveTo)
    {
        var (project, column) = await FindColumnAsync(userId, projectId, columnId);
        if (project.IsMain) throw new BadRequestException(MainColumnsLocked);
        if (project.Columns.Count == 1) throw new BadRequestException("O projeto precisa ter pelo menos uma coluna.");

        var tasks = await _db.Tasks
            .Where(t => t.ProjectId == projectId && t.Status == column.Key)
            .OrderBy(t => t.Position)
            .ToListAsync();

        if (moveTo is not null)
        {
            if (moveTo == column.Key || project.Columns.All(c => c.Key != moveTo))
                throw new BadRequestException("Coluna de destino inválida.");

            var position = await _db.Tasks.CountAsync(t => t.ProjectId == projectId && t.Status == moveTo);
            foreach (var task in tasks)
            {
                task.Status = moveTo;
                task.Position = position++;
                _db.TaskEvents.Add(TaskEvent.Moved(task, column.Key));
            }
        }
        else
        {
            _db.Tasks.RemoveRange(tasks);
        }

        _db.Columns.Remove(column);
        await _db.SaveChangesAsync();

        _logger.LogInformation(
            "Coluna {ColumnId} do projeto {ProjectId} excluída ({TaskCount} tasks {Destino})",
            columnId, projectId, tasks.Count, moveTo is null ? "apagadas" : $"movidas pra {moveTo}");
    }

    // ---------- ajudantes ----------

    // só acha projeto do próprio usuário: o de outra pessoa dá 404, como se não existisse
    private async Task<Project> FindProjectAsync(int userId, int projectId) =>
        await _db.ProjectsOf(userId)
            .Include(p => p.Columns.OrderBy(c => c.Position))
            .FirstOrDefaultAsync(p => p.Id == projectId)
        ?? throw new NotFoundException("Projeto não encontrado.");

    private async Task<(Project Project, BoardColumn Column)> FindColumnAsync(int userId, int projectId, int columnId)
    {
        var project = await FindProjectAsync(userId, projectId);
        var column = project.Columns.FirstOrDefault(c => c.Id == columnId)
            ?? throw new NotFoundException("Coluna não encontrada.");

        return (project, column);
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
