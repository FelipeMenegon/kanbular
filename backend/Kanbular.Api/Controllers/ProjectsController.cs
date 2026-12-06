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
    [HttpGet]
    public async Task<List<Project>> GetAll()
    {
        return await _db.Projects.OrderByDescending(p => p.CreatedAt).ToListAsync();
    }

    // POST /api/projects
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
        };

        _db.Projects.Add(project);
        await _db.SaveChangesAsync();

        return project;
    }

    // PUT /api/projects/5
    [HttpPut("{id}")]
    public async Task<ActionResult<Project>> Update(int id, UpdateProjectRequest request)
    {
        var project = await _db.Projects.FindAsync(id);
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

    // DELETE /api/projects/5 (o banco apaga as tasks e os anexos em cascata)
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var deleted = await _db.Projects.Where(p => p.Id == id).ExecuteDeleteAsync();
        return deleted == 0 ? NotFound() : NoContent();
    }
}
