using Kanbular.Api.Data;
using Kanbular.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Controllers;

[ApiController]
[Route("api/projects")]
public class ProjectsController : ControllerBase
{
    private readonly AppDbContext _db;

    public ProjectsController(AppDbContext db)
    {
        _db = db;
    }

    // GET /api/projects
    // o principal vem primeiro; os outros, do mais novo pro mais antigo
    [HttpGet]
    public async Task<List<Project>> GetAll()
    {
        await EnsureMainProjectAsync();

        return await _db.Projects
            .Include(p => p.Columns.OrderBy(c => c.Position))
            .OrderByDescending(p => p.IsMain)
            .ThenByDescending(p => p.CreatedAt)
            .ToListAsync();
    }

    // POST /api/projects (começa com as 4 colunas padrão)
    [HttpPost]
    public async Task<ActionResult<Project>> Create(CreateProjectRequest request)
    {
        if (ProjectRules.Validate(request.Name, request.Color, request.Style) is { } error)
            return BadRequest(error);

        var project = new Project
        {
            Name = request.Name.Trim(),
            Color = request.Color,
            Style = request.Style,
            Columns = ColumnRules.CreateDefaults(),
        };

        _db.Projects.Add(project);
        await _db.SaveChangesAsync();

        return project;
    }

    // PUT /api/projects/5
    [HttpPut("{id}")]
    public async Task<ActionResult<Project>> Update(int id, UpdateProjectRequest request)
    {
        var project = await _db.Projects
            .Include(p => p.Columns.OrderBy(c => c.Position))
            .FirstOrDefaultAsync(p => p.Id == id);
        if (project is null) return NotFound();

        if (ProjectRules.Validate(request.Name, request.Color, request.Style) is { } error)
            return BadRequest(error);

        project.Name = request.Name.Trim();
        project.Color = request.Color;
        project.Style = request.Style;
        project.Favorite = request.Favorite;

        await _db.SaveChangesAsync();

        return project;
    }

    // DELETE /api/projects/5 (o banco apaga as colunas, tasks e anexos em cascata)
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var project = await _db.Projects.FindAsync(id);
        if (project is null) return NotFound();
        if (project.IsMain) return BadRequest("O projeto principal não pode ser excluído.");

        await _db.Projects.Where(p => p.Id == id).ExecuteDeleteAsync();
        return NoContent();
    }

    // ---------- colunas ----------

    // POST /api/projects/5/columns (a coluna nova entra no fim, à direita)
    [HttpPost("{id}/columns")]
    public async Task<ActionResult<BoardColumn>> CreateColumn(int id, CreateColumnRequest request)
    {
        var project = await _db.Projects.Include(p => p.Columns).FirstOrDefaultAsync(p => p.Id == id);
        if (project is null) return NotFound();
        if (project.IsMain) return BadRequest("As colunas do projeto principal não podem ser alteradas.");

        if (ColumnRules.Validate(request.Name, request.Color) is { } error) return BadRequest(error);
        if (project.Columns.Count >= ColumnRules.MaxColumns)
            return BadRequest($"Um projeto pode ter até {ColumnRules.MaxColumns} colunas.");

        var column = new BoardColumn
        {
            ProjectId = id,
            Key = ColumnRules.NewKey(),
            Name = request.Name.Trim(),
            Color = request.Color,
            Position = project.Columns.Count == 0 ? 0 : project.Columns.Max(c => c.Position) + 1,
        };

        _db.Columns.Add(column);
        await _db.SaveChangesAsync();

        return column;
    }

    // PUT /api/projects/5/columns/12 (renomear ou trocar a cor)
    [HttpPut("{id}/columns/{columnId}")]
    public async Task<ActionResult<BoardColumn>> UpdateColumn(int id, int columnId, UpdateColumnRequest request)
    {
        var (project, column) = await FindColumnAsync(id, columnId);
        if (project is null || column is null) return NotFound();
        if (project.IsMain) return BadRequest("As colunas do projeto principal não podem ser alteradas.");

        if (ColumnRules.Validate(request.Name, request.Color) is { } error) return BadRequest(error);

        column.Name = request.Name.Trim();
        column.Color = request.Color;
        await _db.SaveChangesAsync();

        return column;
    }

    // DELETE /api/projects/5/columns/12?moveTo=todo
    // com moveTo, as tasks da coluna vão pro fim da coluna escolhida;
    // sem moveTo, as tasks da coluna são apagadas junto (com anexos e histórico)
    [HttpDelete("{id}/columns/{columnId}")]
    public async Task<IActionResult> DeleteColumn(int id, int columnId, [FromQuery] string? moveTo)
    {
        var (project, column) = await FindColumnAsync(id, columnId);
        if (project is null || column is null) return NotFound();
        if (project.IsMain) return BadRequest("As colunas do projeto principal não podem ser alteradas.");
        if (project.Columns.Count == 1) return BadRequest("O projeto precisa ter pelo menos uma coluna.");

        var tasks = await _db.Tasks
            .Where(t => t.ProjectId == id && t.Status == column.Key)
            .OrderBy(t => t.Position)
            .ToListAsync();

        if (moveTo is not null)
        {
            if (moveTo == column.Key || project.Columns.All(c => c.Key != moveTo))
                return BadRequest("Coluna de destino inválida.");

            var position = await _db.Tasks.CountAsync(t => t.ProjectId == id && t.Status == moveTo);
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

        return NoContent();
    }

    private async Task<(Project? Project, BoardColumn? Column)> FindColumnAsync(int projectId, int columnId)
    {
        var project = await _db.Projects.Include(p => p.Columns).FirstOrDefaultAsync(p => p.Id == projectId);
        return (project, project?.Columns.FirstOrDefault(c => c.Id == columnId));
    }

    // o app sempre tem um projeto principal: se ainda não existe, cria
    private async Task EnsureMainProjectAsync()
    {
        if (await _db.Projects.AnyAsync(p => p.IsMain)) return;

        _db.Projects.Add(new Project
        {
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
        }
        catch (DbUpdateException)
        {
            // duas requisições ao mesmo tempo: a outra já criou (índice único em IsMain)
            _db.ChangeTracker.Clear();
        }
    }
}
