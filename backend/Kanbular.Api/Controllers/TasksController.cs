using Kanbular.Api.Auth;
using Kanbular.Api.Dtos;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Kanbular.Api.Controllers;

// Só cuida do HTTP; as regras das tasks estão no TaskService.
// [Authorize]: só quem está logado (tem o cookie de sessão) passa; os outros recebem 401
[Authorize]
[ApiController]
[Route("api/tasks")]
public class TasksController : ControllerBase
{
    private readonly TaskService _tasks;
    private readonly CommentService _comments;

    public TasksController(TaskService tasks, CommentService comments)
    {
        _tasks = tasks;
        _comments = comments;
    }

    // quem está logado (o id que está no crachá do cookie)
    private int UserId => User.GetUserId();

    // GET /api/tasks/search?q=relatorio: em todos os projetos da pessoa
    [HttpGet("search")]
    public async Task<TaskSearchResponse> Search([FromQuery] string? q)
    {
        return await _tasks.SearchAsync(UserId, q);
    }

    // GET /api/tasks/stats?projectId=1 (sem projectId: de todos os projetos)
    [HttpGet("stats")]
    public async Task<StatsResponse> GetStats([FromQuery] int? projectId)
    {
        return await _tasks.GetStatsAsync(UserId, projectId);
    }

    // As mudanças respondem o que mudou no quadro (BoardEvent), o mesmo que
    // os outros recebem ao vivo.

    // POST /api/tasks
    [HttpPost]
    public async Task<BoardEvent> Create(CreateTaskRequest request)
    {
        return await _tasks.CreateAsync(UserId, request);
    }

    // PUT /api/tasks/5  { "title": "Novo" }: só os campos que mudaram
    [HttpPut("{id}")]
    public async Task<BoardEvent> Update(int id, UpdateTaskRequest request)
    {
        return await _tasks.UpdateAsync(UserId, id, request);
    }

    // PUT /api/tasks/5/move  { "status": "todo", "beforeId": 8 }
    [HttpPut("{id}/move")]
    public async Task<BoardEvent> Move(int id, MoveTaskRequest request)
    {
        return await _tasks.MoveAsync(UserId, id, request);
    }

    // DELETE /api/tasks/5
    [HttpDelete("{id}")]
    public async Task<BoardEvent> Delete(int id)
    {
        return await _tasks.DeleteAsync(UserId, id);
    }

    // ---------- comentários ----------

    // GET /api/tasks/5/comments
    [HttpGet("{id}/comments")]
    public async Task<List<TaskCommentResponse>> GetComments(int id)
    {
        return await _comments.ListAsync(UserId, id);
    }

    // POST /api/tasks/5/comments  { "text": "Feito!" }: responde a conversa inteira
    [HttpPost("{id}/comments")]
    public async Task<List<TaskCommentResponse>> AddComment(int id, AddTaskCommentRequest request)
    {
        await _comments.AddAsync(UserId, id, request.Text);
        return await _comments.ListAsync(UserId, id);
    }

    // DELETE /api/tasks/5/comments/9
    [HttpDelete("{id}/comments/{commentId}")]
    public async Task<IActionResult> DeleteComment(int id, int commentId)
    {
        await _comments.DeleteAsync(UserId, id, commentId);
        return NoContent();
    }
}
