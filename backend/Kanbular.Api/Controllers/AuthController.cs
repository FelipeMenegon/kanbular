using System.Security.Claims;
using Kanbular.Api.Auth;
using Kanbular.Api.Dtos;
using Kanbular.Api.Errors;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Kanbular.Api.Controllers;

// Cuida da parte HTTP do login: captcha, cookie de sessão e o vaivém com o Google.
// As contas (banco, senha, regras) ficam no AuthService.
[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AuthService _auth;
    private readonly CaptchaVerifier _captcha;
    private readonly IAuthenticationSchemeProvider _schemes;
    private readonly IConfiguration _config;

    public AuthController(
        AuthService auth,
        CaptchaVerifier captcha,
        IAuthenticationSchemeProvider schemes,
        IConfiguration config)
    {
        _auth = auth;
        _captcha = captcha;
        _schemes = schemes;
        _config = config;
    }

    // POST /api/auth/register
    // [EnableRateLimiting]: no máximo 5 tentativas por minuto (ver Program.cs)
    [HttpPost("register")]
    [EnableRateLimiting(AuthSchemes.RateLimitPolicy)]
    public async Task<IActionResult> Register(RegisterRequest request)
    {
        await EnsureHumanAsync(request.CaptchaToken);

        var user = await _auth.RegisterAsync(request);

        // quem acabou de criar a conta já sai logado
        await SignIn(user);

        return StatusCode(StatusCodes.Status201Created, user);
    }

    // POST /api/auth/login
    [HttpPost("login")]
    [EnableRateLimiting(AuthSchemes.RateLimitPolicy)]
    public async Task<UserResponse> Login(LoginRequest request)
    {
        await EnsureHumanAsync(request.CaptchaToken);

        var user = await _auth.LoginAsync(request);
        await SignIn(user);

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
            throw new UnauthorizedException("A conta não existe mais.");
        }

        return user;
    }

    // PUT /api/auth/me (por enquanto só o nome)
    [Authorize]
    [HttpPut("me")]
    public async Task<UserResponse> UpdateMe(UpdateProfileRequest request)
    {
        var user = await _auth.UpdateNameAsync(User.GetUserId(), request.Name);

        // o crachá tem o nome antigo: grava um novo no cookie
        await SignIn(user);

        return user;
    }

    // POST /api/auth/logout
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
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

        var email = result.Principal?.FindFirstValue(ClaimTypes.Email);
        if (!result.Succeeded || string.IsNullOrWhiteSpace(email))
        {
            return Redirect(FrontendUrl("/login?google=erro"));
        }

        var name = result.Principal.FindFirstValue(ClaimTypes.Name);
        var user = await _auth.FindOrCreateGoogleUserAsync(email, name);

        await SignIn(user);

        return Redirect(FrontendUrl("/my-projects"));
    }

    // ---------- ajudantes (private: não são rotas) ----------

    // Monta o crachá do usuário e grava no cookie. Usado no login, no cadastro,
    // no Google e quando o nome muda.
    private async Task SignIn(UserResponse user)
    {
        // cada claim é uma linha do crachá
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.Name),
            new Claim(ClaimTypes.Email, user.Email),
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
            throw new BadRequestException("Confirme que você não é um robô.", code: "captcha");
        }
    }

    private string FrontendUrl(string path) =>
        (_config["FrontendUrl"] ?? "http://localhost:4200") + path;
}
