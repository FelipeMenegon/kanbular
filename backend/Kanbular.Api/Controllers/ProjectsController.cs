using Kanbular.Api.Auth;
using Kanbular.Api.Dtos;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Kanbular.Api.Controllers;

// Só cuida do HTTP: lê a rota e o corpo, chama o ProjectService e devolve.
// As regras estão no service; os erros viram resposta no GlobalExceptionHandler.
// [Authorize]: só quem está logado (tem o cookie de sessão) passa; os outros recebem 401
[Authorize]
[ApiController]
[Route("api/projects")]
public class ProjectsController : ControllerBase
{
    private readonly ProjectService _projects;

    public ProjectsController(ProjectService projects)
    {
        _projects = projects;
    }

    // quem está logado (o id que está no crachá do cookie)
    private int UserId => User.GetUserId();

    // GET /api/projects
    [HttpGet]
    public async Task<List<ProjectResponse>> GetAll()
    {
        return await _projects.GetAllAsync(UserId);
    }

    // POST /api/projects
    [HttpPost]
    public async Task<ProjectResponse> Create(CreateProjectRequest request)
    {
        return await _projects.CreateAsync(UserId, request);
    }

    // PUT /api/projects/5
    [HttpPut("{id}")]
    public async Task<ProjectResponse> Update(int id, UpdateProjectRequest request)
    {
        return await _projects.UpdateAsync(UserId, id, request);
    }

    // DELETE /api/projects/5
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        await _projects.DeleteAsync(UserId, id);
        return NoContent();
    }

    // ---------- colunas ----------

    // POST /api/projects/5/columns
    [HttpPost("{id}/columns")]
    public async Task<ColumnResponse> CreateColumn(int id, CreateColumnRequest request)
    {
        return await _projects.CreateColumnAsync(UserId, id, request);
    }

    // PUT /api/projects/5/columns/12
    [HttpPut("{id}/columns/{columnId}")]
    public async Task<ColumnResponse> UpdateColumn(int id, int columnId, UpdateColumnRequest request)
    {
        return await _projects.UpdateColumnAsync(UserId, id, columnId, request);
    }

    // DELETE /api/projects/5/columns/12?moveTo=todo
    [HttpDelete("{id}/columns/{columnId}")]
    public async Task<IActionResult> DeleteColumn(int id, int columnId, [FromQuery] string? moveTo)
    {
        await _projects.DeleteColumnAsync(UserId, id, columnId, moveTo);
        return NoContent();
    }

    // ---------- pessoas do projeto (só o dono e os admins) ----------

    // PUT /api/projects/5/members/7/permissions  { "isAdmin": false, "blockedColumnIds": [12] }
    [HttpPut("{id}/members/{memberId}/permissions")]
    public async Task<IActionResult> SetMemberPermissions(int id, int memberId, MemberPermissionsRequest request)
    {
        await _projects.SetMemberPermissionsAsync(UserId, id, memberId, request);
        return NoContent();
    }

    // DELETE /api/projects/5/members/7: tira a pessoa do projeto
    [HttpDelete("{id}/members/{memberId}")]
    public async Task<IActionResult> RemoveMember(int id, int memberId)
    {
        await _projects.RemoveMemberAsync(UserId, id, memberId);
        return NoContent();
    }
}
