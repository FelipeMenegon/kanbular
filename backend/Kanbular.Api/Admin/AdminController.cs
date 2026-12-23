using Microsoft.AspNetCore.Mvc;

namespace Kanbular.Api.Admin;

// As rotas do painel. Quem pode chamar é decidido no PanelOnlyAttribute.
[PanelOnly]
[ApiController]
[Route("api/panel")]
public class AdminController : ControllerBase
{
    private readonly AdminPanel _panel;
    private readonly AdminService _admin;

    public AdminController(AdminPanel panel, AdminService admin)
    {
        _panel = panel;
        _admin = admin;
    }

    private string? Token => Request.Cookies[PanelOnlyAttribute.Cookie];

    // ---------- entrar e sair ----------

    // o front pergunta se o endereço digitado é o do painel (404 = não é)
    [PanelOpen]
    [HttpGet]
    public PanelStatus Status() => new(_panel.IsSignedIn(Token));

    [PanelOpen]
    [HttpPost("login")]
    public async Task<IActionResult> Login(PanelLoginRequest request)
    {
        if (_panel.SignIn(request.Password) is not { } token)
        {
            await _admin.LogAsync("Senha errada ao entrar no painel");
            return Unauthorized();
        }

        // Strict: o navegador só manda o cookie em pedidos que saem do próprio site.
        // Sem Expires: some ao fechar o navegador (o prazo de verdade é o do servidor).
        Response.Cookies.Append(PanelOnlyAttribute.Cookie, token, CookieOptions);
        await _admin.LogAsync("Entrou no painel");
        return NoContent();
    }

    [HttpPost("logout")]
    public IActionResult Logout()
    {
        _panel.SignOut(Token);
        Response.Cookies.Delete(PanelOnlyAttribute.Cookie, CookieOptions);
        return NoContent();
    }

    // ---------- dados ----------

    [HttpGet("summary")]
    public Task<PanelSummary> Summary() => _admin.SummaryAsync();

    [HttpGet("log")]
    public Task<List<PanelLogEntry>> Log() => _admin.LogEntriesAsync();

    [HttpGet("users")]
    public Task<PanelPage<PanelUser>> Users(string? search, int page = 0) => _admin.UsersAsync(search, page);

    [HttpPut("users/{id:int}")]
    public async Task<IActionResult> UpdateUser(int id, PanelUpdateUserRequest request)
    {
        await _admin.UpdateUserAsync(id, request);
        return NoContent();
    }

    [HttpPost("users/{id:int}/password")]
    public Task<PanelNewPassword> ResetPassword(int id) => _admin.ResetPasswordAsync(id);

    [HttpPut("users/{id:int}/blocked")]
    public async Task<IActionResult> SetBlocked(int id, PanelBlockRequest request)
    {
        await _admin.SetBlockedAsync(id, request.Blocked);
        return NoContent();
    }

    [HttpDelete("users/{id:int}/sessions")]
    public async Task<IActionResult> EndSessions(int id)
    {
        await _admin.EndSessionsAsync(id);
        return NoContent();
    }

    [HttpDelete("users/{id:int}/photo")]
    public async Task<IActionResult> RemovePhoto(int id)
    {
        await _admin.RemovePhotoAsync(id);
        return NoContent();
    }

    [HttpDelete("users/{id:int}")]
    public async Task<IActionResult> DeleteUser(int id)
    {
        await _admin.DeleteUserAsync(id);
        return NoContent();
    }

    [HttpGet("projects")]
    public Task<PanelPage<PanelProject>> Projects(string? search, int page = 0) => _admin.ProjectsAsync(search, page);

    [HttpDelete("projects/{id:int}")]
    public async Task<IActionResult> DeleteProject(int id)
    {
        await _admin.DeleteProjectAsync(id);
        return NoContent();
    }

    // ---------- Marketplace ----------

    [HttpGet("templates")]
    public Task<PanelPage<PanelTemplate>> Templates(string? search, int page = 0) => _admin.TemplatesAsync(search, page);

    [HttpDelete("templates/{id:int}")]
    public async Task<IActionResult> DeleteTemplate(int id)
    {
        await _admin.DeleteTemplateAsync(id);
        return NoContent();
    }

    [HttpGet("comments")]
    public Task<PanelPage<PanelComment>> Comments(string? search, int page = 0) => _admin.CommentsAsync(search, page);

    [HttpDelete("comments/{id:int}")]
    public async Task<IActionResult> DeleteComment(int id)
    {
        await _admin.DeleteCommentAsync(id);
        return NoContent();
    }

    [HttpGet("reports")]
    public Task<PanelPage<PanelReport>> Reports(string? search, int page = 0) => _admin.ReportsAsync(search, page);

    // não era nada: o que foi denunciado continua no ar
    [HttpDelete("reports/{id:int}")]
    public async Task<IActionResult> DismissReport(int id)
    {
        await _admin.DismissReportAsync(id);
        return NoContent();
    }

    private static CookieOptions CookieOptions => new()
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        Path = "/api/panel",
    };
}
