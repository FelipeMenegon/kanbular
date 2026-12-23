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
    private readonly TaskService _tasks;

    public ProjectsController(ProjectService projects, TaskService tasks)
    {
        _projects = projects;
        _tasks = tasks;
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

    // GET /api/projects/5/board: as colunas e as tasks, pra abrir o quadro
    [HttpGet("{id}/board")]
    public async Task<BoardResponse> GetBoard(int id)
    {
        return await _tasks.GetBoardAsync(UserId, id);
    }

    // PUT /api/projects/5/favorite  { "favorite": true }
    [HttpPut("{id}/favorite")]
    public async Task<IActionResult> SetFavorite(int id, FavoriteRequest request)
    {
        await _projects.SetFavoriteAsync(UserId, id, request.Favorite);
        return NoContent();
    }

    // PUT /api/projects/5
    [HttpPut("{id}")]
    public async Task<ProjectResponse> Update(int id, UpdateProjectRequest request)
    {
        return await _projects.UpdateAsync(UserId, id, request);
    }

    // POST /api/projects/5/unlock: destrava a cópia de um template (só o dono)
    [HttpPost("{id}/unlock")]
    public async Task<IActionResult> Unlock(int id)
    {
        await _projects.UnlockAsync(UserId, id);
        return NoContent();
    }

    // PUT /api/projects/5/owner  { "userId": 7 }: passa o projeto pra outra pessoa (só o dono)
    [HttpPut("{id}/owner")]
    public async Task<IActionResult> Transfer(int id, TransferProjectRequest request)
    {
        await _projects.TransferAsync(UserId, id, request.UserId);
        return NoContent();
    }

    // DELETE /api/projects/5
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        await _projects.DeleteAsync(UserId, id);
        return NoContent();
    }

    // ---------- colunas (respondem o que mudou no quadro) ----------

    // POST /api/projects/5/columns
    [HttpPost("{id}/columns")]
    public async Task<BoardEvent> CreateColumn(int id, CreateColumnRequest request)
    {
        return await _projects.CreateColumnAsync(UserId, id, request);
    }

    // PUT /api/projects/5/columns/order  { "columnIds": [14, 12, 13] }
    [HttpPut("{id}/columns/order")]
    public async Task<BoardEvent> ReorderColumns(int id, ReorderColumnsRequest request)
    {
        return await _projects.ReorderColumnsAsync(UserId, id, request.ColumnIds);
    }

    // PUT /api/projects/5/columns/12
    [HttpPut("{id}/columns/{columnId:int}")]
    public async Task<BoardEvent> UpdateColumn(int id, int columnId, UpdateColumnRequest request)
    {
        return await _projects.UpdateColumnAsync(UserId, id, columnId, request);
    }

    // PUT /api/projects/5/columns/12/sort  { "sort": "manual" }
    [HttpPut("{id}/columns/{columnId}/sort")]
    public async Task<BoardEvent> SortColumn(int id, int columnId, SortColumnRequest request)
    {
        return await _projects.SortColumnAsync(UserId, id, columnId, request.Sort);
    }

    // DELETE /api/projects/5/columns/12?moveTo=todo
    [HttpDelete("{id}/columns/{columnId}")]
    public async Task<BoardEvent> DeleteColumn(int id, int columnId, [FromQuery] string? moveTo)
    {
        return await _projects.DeleteColumnAsync(UserId, id, columnId, moveTo);
    }

    // ---------- pessoas do projeto (só o dono e os admins) ----------

    // PUT /api/projects/5/members/7/permissions  { "isAdmin": false, "blockedColumnIds": [12], "canInvite": false }
    [HttpPut("{id}/members/{memberId}/permissions")]
    public async Task<IActionResult> SetMemberPermissions(int id, int memberId, MemberPermissionsRequest request)
    {
        await _projects.SetMemberPermissionsAsync(UserId, id, memberId, request);
        return NoContent();
    }

    // DELETE /api/projects/5/members/me: eu saio do projeto (qualquer membro)
    [HttpDelete("{id}/members/me")]
    public async Task<IActionResult> Leave(int id)
    {
        await _projects.LeaveAsync(UserId, id);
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
