using System.Security.Claims;
using Kanbular.Api.Auth;
using Kanbular.Api.Dtos;
using Kanbular.Api.Errors;
using Kanbular.Api.Localization;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Net.Http.Headers;

namespace Kanbular.Api.Controllers;

// Cuida da parte HTTP do login: captcha, cookie de sessão e o vaivém com o Google.
// As contas (banco, senha, regras) ficam no AuthService; as sessões
// conectadas, no SessionService.
[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AuthService _auth;
    private readonly SessionService _sessions;
    private readonly EmailConfirmationService _confirmation;
    private readonly CaptchaVerifier _captcha;
    private readonly KnownDevices _devices;
    private readonly DataExportService _export;
    private readonly IAuthenticationSchemeProvider _schemes;
    private readonly IConfiguration _config;

    public AuthController(
        AuthService auth,
        SessionService sessions,
        EmailConfirmationService confirmation,
        CaptchaVerifier captcha,
        KnownDevices devices,
        DataExportService export,
        IAuthenticationSchemeProvider schemes,
        IConfiguration config)
    {
        _auth = auth;
        _sessions = sessions;
        _confirmation = confirmation;
        _captcha = captcha;
        _devices = devices;
        _export = export;
        _schemes = schemes;
        _config = config;
    }

    // POST /api/auth/register
    // [EnableRateLimiting]: no máximo 20 tentativas por minuto (ver Program.cs)
    [HttpPost("register")]
    [EnableRateLimiting(AuthSchemes.RateLimitPolicy)]
    public async Task<IActionResult> Register(RegisterRequest request)
    {
        await EnsureHumanAsync(request.CaptchaToken);

        var user = await _auth.RegisterAsync(request);

        // quem acabou de criar a conta já sai logado
        await StartSession(user);

        return StatusCode(StatusCodes.Status201Created, user);
    }

    // POST /api/auth/login
    [HttpPost("login")]
    [EnableRateLimiting(AuthSchemes.RateLimitPolicy)]
    public async Task<UserResponse> Login(LoginRequest request)
    {
        await EnsureHumanAsync(request.CaptchaToken);

        var user = await _auth.LoginAsync(request, _devices.Read(Request.Cookies[KnownDevices.Cookie]));
        await StartSession(user);

        return user;
    }

    // GET /api/auth/me
    // Lê do banco (e não só do crachá) pra devolver o nome atualizado e pra
    // perceber se a conta foi apagada: nesse caso, encerra a sessão.
    [Authorize]
    [HttpGet("me")]
    public async Task<UserResponse> Me()
    {
        var user = await _auth.FindAsync(User.GetUserId());

        if (user is null)
        {
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            throw new UnauthorizedException(T("A conta não existe mais."));
        }

        return user;
    }

    // PUT /api/auth/me: nomes, pronomes, cargo, cor do avatar e foto
    [Authorize]
    [HttpPut("me")]
    public async Task<UserResponse> UpdateMe(UpdateProfileRequest request)
    {
        var user = await _auth.UpdateProfileAsync(User.GetUserId(), request);

        // o crachá tem o nome antigo: grava um novo no cookie (mesma sessão)
        await SignIn(user, CurrentSessionId);

        return user;
    }

    // PUT /api/auth/me/password
    // rate limit: sem ele, dava pra chutar a senha atual sem parar
    [Authorize]
    [HttpPut("me/password")]
    [EnableRateLimiting(AuthSchemes.RateLimitPolicy)]
    public async Task<UserResponse> ChangePassword(ChangePasswordRequest request)
    {
        var user = await _auth.ChangePasswordAsync(User.GetUserId(), request);

        // se alguém sabia a senha antiga e estava logado em outro lugar, sai
        await _sessions.EndOthersAsync(user.Id, CurrentSessionId);

        return user;
    }

    // PUT /api/auth/me/email
    [Authorize]
    [HttpPut("me/email")]
    [EnableRateLimiting(AuthSchemes.RateLimitPolicy)]
    public async Task<UserResponse> ChangeEmail(ChangeEmailRequest request)
    {
        var user = await _auth.ChangeEmailAsync(User.GetUserId(), request);

        // o crachá tem o e-mail antigo: grava um novo no cookie (mesma sessão)
        await SignIn(user, CurrentSessionId);

        return user;
    }

    // POST /api/auth/me/email/code: manda o código que confirma o e-mail. Quem pede é a
    // tela de confirmar, ao abrir: criar a conta não espera o e-mail sair.
    [Authorize]
    [HttpPost("me/email/code")]
    [EnableRateLimiting(AuthSchemes.RateLimitPolicy)]
    public Task<EmailCodeResponse> SendEmailCode() => _confirmation.SendCodeAsync(User.GetUserId());

    // POST /api/auth/me/email/confirm  { "code": "123456" }
    [Authorize]
    [HttpPost("me/email/confirm")]
    [EnableRateLimiting(AuthSchemes.RateLimitPolicy)]
    public Task<UserResponse> ConfirmEmail(ConfirmEmailRequest request) =>
        _confirmation.ConfirmAsync(User.GetUserId(), request.Code);

    // PUT /api/auth/me/terms: aceita a versão nova dos termos
    [Authorize]
    [HttpPut("me/terms")]
    public Task<UserResponse> AcceptTerms(AcceptTermsRequest request) =>
        _auth.AcceptTermsAsync(User.GetUserId(), request.Version);

    // GET /api/auth/me/export: a cópia dos dados da pessoa, num .zip. Vai sendo
    // montado enquanto baixa: nunca fica inteiro na memória.
    [Authorize]
    [HttpGet("me/export")]
    [EnableRateLimiting(DataExportService.RateLimitPolicy)]
    public async Task Export()
    {
        var disposition = new ContentDispositionHeaderValue("attachment");
        disposition.SetHttpFileName($"kanbular-{ExportNames.Of("meus-dados")}-{DateTime.UtcNow:yyyy-MM-dd}.zip");
        Response.ContentType = "application/zip";
        Response.Headers.ContentDisposition = disposition.ToString();
        Response.Headers.CacheControl = "no-store";

        // o ZipArchive escreve os cabeçalhos dele (poucos bytes) de forma síncrona
        HttpContext.Features.GetRequiredFeature<IHttpBodyControlFeature>().AllowSynchronousIO = true;
        await _export.WriteAsync(User.GetUserId(), Response.Body, HttpContext.RequestAborted);
    }

    // DELETE /api/auth/me: exclui a conta e tudo que é dela
    // rate limit: como no trocar senha, não dá pra chutar a senha sem parar
    [Authorize]
    [HttpDelete("me")]
    [EnableRateLimiting(AuthSchemes.RateLimitPolicy)]
    public async Task<IActionResult> DeleteMe(DeleteAccountRequest request)
    {
        await _auth.DeleteAccountAsync(User.GetUserId(), request);

        // as sessões já sumiram com a conta; falta o navegador apagar o cookie
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }

    // ---------- sessões conectadas ----------

    // GET /api/auth/me/sessions: onde a conta está logada
    [Authorize]
    [HttpGet("me/sessions")]
    public Task<List<SessionResponse>> Sessions() =>
        _sessions.ListAsync(User.GetUserId(), CurrentSessionId);

    // DELETE /api/auth/me/sessions/{id}: encerra uma sessão de outro lugar
    // {id:guid}: a rota só aceita um Guid ali (outra coisa vira 404)
    [Authorize]
    [HttpDelete("me/sessions/{id:guid}")]
    public async Task<IActionResult> EndSession(Guid id)
    {
        await _sessions.EndAsync(User.GetUserId(), id, CurrentSessionId);
        return NoContent();
    }

    // DELETE /api/auth/me/sessions: sai de todos os outros lugares
    [Authorize]
    [HttpDelete("me/sessions")]
    public async Task<IActionResult> EndOtherSessions()
    {
        await _sessions.EndOthersAsync(User.GetUserId(), CurrentSessionId);
        return NoContent();
    }

    // POST /api/auth/logout
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        // apaga a sessão da tabela: mesmo que o cookie tenha sido copiado, não vale mais
        if (User.GetSessionId() is { } sessionId) await _sessions.EndCurrentAsync(sessionId);

        // manda o navegador apagar o cookie
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }

    // ---------- login com Google ----------
    //
    // 1. O botão do Angular abre GET /api/auth/google (a página inteira navega).
    // 2. O Challenge manda o navegador pra tela de login do Google.
    // 3. A pessoa entra lá; o Google devolve pra /api/auth/google/callback, que o
    //    próprio pacote do Google trata e grava no cookie de passagem (External).
    // 4. Em seguida o navegador vem pra /api/auth/google/done (abaixo), que acha
    //    ou cria o usuário, cria a sessão normal e volta pro Angular.
    //
    // Aqui os erros viram redirect (e não JSON), porque quem chega nessas rotas
    // é a página inteira do navegador, não uma chamada do Angular.

    // GET /api/auth/google
    [HttpGet("google")]
    public async Task<IActionResult> Google()
    {
        // sem Client ID/Secret configurados, o Google não foi ligado no Program.cs
        if (await _schemes.GetSchemeAsync(GoogleDefaults.AuthenticationScheme) is null)
        {
            return Redirect(FrontendUrl("/login?google=indisponivel"));
        }

        var properties = new AuthenticationProperties { RedirectUri = Url.Action(nameof(GoogleDone)) };
        return Challenge(properties, GoogleDefaults.AuthenticationScheme);
    }

    // GET /api/auth/google/done
    [HttpGet("google/done")]
    public async Task<IActionResult> GoogleDone()
    {
        // lê o que o Google respondeu e já apaga o cookie de passagem
        var result = await HttpContext.AuthenticateAsync(AuthSchemes.External);
        await HttpContext.SignOutAsync(AuthSchemes.External);

        // a conta é achada pelo e-mail: ele só vale como prova se o Google confirmou
        var email = result.Principal?.FindFirstValue(ClaimTypes.Email);
        var verified = bool.TryParse(result.Principal?.FindFirstValue(UserClaims.EmailVerified), out var v) && v;
        if (!result.Succeeded || string.IsNullOrWhiteSpace(email) || !verified)
        {
            return Redirect(FrontendUrl("/login?google=erro"));
        }

        var name = result.Principal.FindFirstValue(ClaimTypes.Name);
        GoogleLogin login;
        try
        {
            login = await _auth.FindOrCreateGoogleUserAsync(email, name);
        }
        catch (ForbiddenException)
        {
            return Redirect(FrontendUrl("/login?google=bloqueada"));
        }

        await StartSession(login.User);

        // a senha saiu (ver FindOrCreateGoogleUserAsync): a tela explica e oferece criar outra
        return Redirect(FrontendUrl(login.PasswordRemoved ? "/settings/manage?google=senha" : "/my-projects"));
    }

    // ---------- ajudantes (private: não são rotas) ----------

    // a sessão deste navegador. Em rota com [Authorize] ela sempre existe:
    // o OnValidatePrincipal (Program.cs) recusa cookie sem sessão.
    private Guid CurrentSessionId => User.GetSessionId()!.Value;

    // login, cadastro e Google: cria uma sessão nova (uma linha na tabela) e
    // grava o crachá com o id dela
    private async Task StartSession(UserResponse user)
    {
        var sessionId = await _sessions.CreateAsync(user.Id, Request.Headers.UserAgent.ToString());
        await SignIn(user, sessionId);

        // Lax, e não Strict: na volta do Google o navegador também precisa mandar
        Response.Cookies.Append(
            KnownDevices.Cookie,
            _devices.Remember(Request.Cookies[KnownDevices.Cookie], user.Id),
            new CookieOptions
            {
                HttpOnly = true, Secure = true, SameSite = Microsoft.AspNetCore.Http.SameSiteMode.Lax,
                Path = "/api/auth", MaxAge = KnownDevices.Lifetime, IsEssential = true,
            });
    }

    // Monta o crachá do usuário e grava no cookie. Também usado quando o nome
    // ou o e-mail mudam (aí com a mesma sessão).
    private async Task SignIn(UserResponse user, Guid sessionId)
    {
        // cada claim é uma linha do crachá
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.Name),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(UserClaims.SessionId, sessionId.ToString()),
        };

        // o crachá (identity) e a pessoa que usa o crachá (principal)
        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        var principal = new ClaimsPrincipal(identity);

        // criptografa a pessoa e grava no cookie kanbular_session da resposta
        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
    }

    // pergunta à Cloudflare se é uma pessoa; se não for, para aqui com 400.
    // code "captcha" vira "error": "captcha" na resposta, e o Angular mostra a mensagem certa
    private async Task EnsureHumanAsync(string? captchaToken)
    {
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString();

        if (!await _captcha.IsHumanAsync(captchaToken, ip))
        {
            throw new BadRequestException(T("Confirme que você não é um robô."), code: "captcha");
        }
    }

    private string FrontendUrl(string path) =>
        (_config["FrontendUrl"] ?? "http://localhost:4200") + path;
}
