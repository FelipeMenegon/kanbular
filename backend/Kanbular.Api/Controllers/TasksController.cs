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

    public TasksController(TaskService tasks)
    {
        _tasks = tasks;
    }

    // quem está logado (o id que está no crachá do cookie)
    private int UserId => User.GetUserId();

    // GET /api/tasks?projectId=1 (sem projectId: as tasks de todos os projetos)
    [HttpGet]
    public async Task<List<TaskResponse>> GetAll([FromQuery] int? projectId)
    {
        return await _tasks.GetAllAsync(UserId, projectId);
    }

    // GET /api/tasks/events?projectId=1 (sem projectId: de todos os projetos)
    [HttpGet("events")]
    public async Task<List<TaskEventResponse>> GetEvents([FromQuery] int? projectId)
    {
        return await _tasks.GetEventsAsync(UserId, projectId);
    }

    // POST /api/tasks
    [HttpPost]
    public async Task<TaskResponse> Create(CreateTaskRequest request)
    {
        return await _tasks.CreateAsync(UserId, request);
    }

    // PUT /api/tasks/5
    [HttpPut("{id}")]
    public async Task<TaskResponse> Update(int id, UpdateTaskRequest request)
    {
        return await _tasks.UpdateAsync(UserId, id, request);
    }

    // PUT /api/tasks/reorder
    [HttpPut("reorder")]
    public async Task<IActionResult> Reorder(ReorderColumnRequest request)
    {
        await _tasks.ReorderAsync(UserId, request);
        return NoContent();
    }

    // PUT /api/tasks/5/move
    [HttpPut("{id}/move")]
    public async Task<IActionResult> Move(int id, MoveTaskRequest request)
    {
        await _tasks.MoveAsync(UserId, id, request);
        return NoContent();
    }
}
