using Kanbular.Api.Auth;
using Kanbular.Api.Dtos;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Kanbular.Api.Controllers;

// As notificações do sino; as regras estão no ActivityService.
[Authorize]
[ApiController]
[Route("api/activities")]
public class ActivitiesController : ControllerBase
{
    private readonly ActivityService _activities;

    public ActivitiesController(ActivityService activities)
    {
        _activities = activities;
    }

    private int UserId => User.GetUserId();

    // GET /api/activities: as últimas, da mais nova pra mais antiga
    [HttpGet]
    public async Task<List<ActivityResponse>> GetAll()
    {
        return await _activities.ListAsync(UserId);
    }

    // POST /api/activities/read  { "ids": [3, 4] }
    [HttpPost("read")]
    public async Task<IActionResult> MarkRead(ReadActivitiesRequest request)
    {
        await _activities.MarkReadAsync(UserId, request.Ids);
        return NoContent();
    }
}
