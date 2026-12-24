using Kanbular.Api.Auth;
using Kanbular.Api.Dtos;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Kanbular.Api.Controllers;

// Convites de projeto; as regras estão no ProjectInviteService.
[Authorize]
[ApiController]
public class InvitesController : ControllerBase
{
    private readonly ProjectInviteService _invites;

    public InvitesController(ProjectInviteService invites)
    {
        _invites = invites;
    }

    private int UserId => User.GetUserId();

    // GET /api/invites: os que eu recebi
    [HttpGet("api/invites")]
    public async Task<List<ProjectInviteResponse>> GetReceived()
    {
        return await _invites.ListReceivedAsync(UserId);
    }

    // POST /api/projects/5/invites  { "userId": 7 }
    [HttpPost("api/projects/{projectId}/invites")]
    [ConfirmedEmailOnly]
    public async Task<IActionResult> Send(int projectId, SendProjectInviteRequest request)
    {
        await _invites.SendAsync(UserId, projectId, request.UserId);
        return NoContent();
    }

    // POST /api/invites/3/accept
    [HttpPost("api/invites/{id}/accept")]
    public async Task<IActionResult> Accept(int id)
    {
        await _invites.AcceptAsync(UserId, id);
        return NoContent();
    }

    // DELETE /api/invites/3: recusar (quem recebeu) ou cancelar (quem convida)
    [HttpDelete("api/invites/{id}")]
    public async Task<IActionResult> Remove(int id)
    {
        await _invites.RemoveAsync(UserId, id);
        return NoContent();
    }
}
