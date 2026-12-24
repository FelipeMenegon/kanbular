using Kanbular.Api.Auth;
using Kanbular.Api.Dtos;
using Kanbular.Api.Rules;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Kanbular.Api.Controllers;

// Só cuida do HTTP; as regras estão no CollaborationService.
[Authorize]
[ApiController]
[Route("api/collaborators")]
public class CollaboratorsController : ControllerBase
{
    private readonly CollaborationService _collab;

    public CollaboratorsController(CollaborationService collab)
    {
        _collab = collab;
    }

    private int UserId => User.GetUserId();

    // GET /api/collaborators: colaboradores + pedidos recebidos e enviados
    [HttpGet]
    public async Task<CollabOverviewResponse> GetOverview()
    {
        return await _collab.GetOverviewAsync(UserId);
    }

    // GET /api/collaborators/code: o meu código (criado na primeira vez)
    [HttpGet("code")]
    public async Task<CollabCodeResponse> GetCode()
    {
        return await _collab.GetCodeAsync(UserId);
    }

    // POST /api/collaborators/code: troca por um código novo
    [HttpPost("code")]
    public async Task<CollabCodeResponse> RegenerateCode()
    {
        return await _collab.RegenerateCodeAsync(UserId);
    }

    // GET /api/collaborators/invite/7X3Q9MKA: de quem é o código (tela do QR)
    // [EnableRateLimiting]: poucas tentativas por minuto, pra ninguém sair
    // testando códigos até achar o de alguém (ver Program.cs)
    [HttpGet("invite/{code}")]
    [EnableRateLimiting(CollabRules.RateLimitPolicy)]
    public async Task<CollabInviteResponse> GetInvite(string code)
    {
        return await _collab.GetInviteAsync(UserId, code);
    }

    // POST /api/collaborators/requests  { "code": "7X3Q9MKA" }
    [HttpPost("requests")]
    [ConfirmedEmailOnly]
    [EnableRateLimiting(CollabRules.RateLimitPolicy)]
    public async Task<SendCollabResponse> SendRequest(SendCollabRequest request)
    {
        return await _collab.SendRequestAsync(UserId, request.Code);
    }

    // POST /api/collaborators/requests/5/accept
    [HttpPost("requests/{id}/accept")]
    public async Task<IActionResult> Accept(int id)
    {
        await _collab.AcceptAsync(UserId, id);
        return NoContent();
    }

    // DELETE /api/collaborators/requests/5: recusar, cancelar ou desfazer
    [HttpDelete("requests/{id}")]
    public async Task<IActionResult> Remove(int id)
    {
        await _collab.RemoveAsync(UserId, id);
        return NoContent();
    }
}
