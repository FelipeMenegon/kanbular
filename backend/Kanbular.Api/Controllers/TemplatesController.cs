using Kanbular.Api.Auth;
using Kanbular.Api.Dtos;
using Kanbular.Api.Rules;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Kanbular.Api.Controllers;

// O Marketplace. Só cuida do HTTP; as regras estão no TemplateService.
// [EnableRateLimiting] no que cria coisas: segura robô e spam (ver Program.cs)
[Authorize]
[ApiController]
[Route("api/templates")]
public class TemplatesController : ControllerBase
{
    private readonly TemplateService _templates;

    public TemplatesController(TemplateService templates)
    {
        _templates = templates;
    }

    private int UserId => User.GetUserId();

    // GET /api/templates?search=vida&category=personal&sort=likes&mine=true&page=1
    [HttpGet]
    public Task<TemplatePage> List(string? search, string? category, string? sort, bool mine = false, int page = 0) =>
        _templates.ListAsync(UserId, search, category, sort, mine, page);

    // GET /api/templates/5: com o quadro completo
    [HttpGet("{id:int}")]
    public Task<TemplateResponse> Get(int id) => _templates.GetAsync(UserId, id);

    [HttpPost]
    [ConfirmedEmailOnly]
    [EnableRateLimiting(TemplateRules.RateLimitPolicy)]
    public Task<TemplateResponse> Create(SaveTemplateRequest request) => _templates.CreateAsync(UserId, request);

    [HttpPut("{id:int}")]
    [ConfirmedEmailOnly]
    [EnableRateLimiting(TemplateRules.RateLimitPolicy)]
    public Task<TemplateResponse> Update(int id, SaveTemplateRequest request) =>
        _templates.UpdateAsync(UserId, id, request);

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await _templates.DeleteAsync(UserId, id);
        return NoContent();
    }

    // POST /api/templates/5/use: devolve o projeto criado com a cópia
    [HttpPost("{id:int}/use")]
    [EnableRateLimiting(TemplateRules.RateLimitPolicy)]
    public Task<ProjectResponse> Use(int id) => _templates.UseAsync(UserId, id);

    [HttpPut("{id:int}/like")]
    public async Task<IActionResult> Like(int id)
    {
        await _templates.SetLikeAsync(UserId, id, liked: true);
        return NoContent();
    }

    [HttpDelete("{id:int}/like")]
    public async Task<IActionResult> Unlike(int id)
    {
        await _templates.SetLikeAsync(UserId, id, liked: false);
        return NoContent();
    }

    [HttpPost("{id:int}/report")]
    [EnableRateLimiting(TemplateRules.RateLimitPolicy)]
    public async Task<IActionResult> Report(int id, TemplateReportRequest request)
    {
        await _templates.ReportAsync(UserId, id, commentId: null, request);
        return NoContent();
    }

    // ---------- comentários ----------

    // GET /api/templates/5/comments?before=120
    [HttpGet("{id:int}/comments")]
    public Task<List<TemplateCommentResponse>> Comments(int id, int? before) =>
        _templates.ListCommentsAsync(UserId, id, before);

    [HttpPost("{id:int}/comments")]
    [ConfirmedEmailOnly]
    [EnableRateLimiting(TemplateRules.RateLimitPolicy)]
    public Task<TemplateCommentResponse> AddComment(int id, TemplateCommentRequest request) =>
        _templates.AddCommentAsync(UserId, id, request.Text);

    [HttpPost("{id:int}/comments/{commentId:int}/report")]
    [EnableRateLimiting(TemplateRules.RateLimitPolicy)]
    public async Task<IActionResult> ReportComment(int id, int commentId, TemplateReportRequest request)
    {
        await _templates.ReportAsync(UserId, id, commentId, request);
        return NoContent();
    }

    [HttpDelete("{id:int}/comments/{commentId:int}")]
    public async Task<IActionResult> DeleteComment(int id, int commentId)
    {
        await _templates.DeleteCommentAsync(UserId, id, commentId);
        return NoContent();
    }
}
