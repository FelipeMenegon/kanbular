using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Kanbular.Api.Auth;
using Kanbular.Api.Data;
using Kanbular.Api.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private const int NameMaxLength = 80;

    private readonly AppDbContext _db;
    private readonly CaptchaVerifier _captcha;
    private readonly IAuthenticationSchemeProvider _schemes;
    private readonly IConfiguration _config;

    public AuthController(
        AppDbContext db,
        CaptchaVerifier captcha,
        IAuthenticationSchemeProvider schemes,
        IConfiguration config)
    {
        _db = db;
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
        if (!await IsHumanAsync(request.CaptchaToken))
        {
            return CaptchaFailed();
        }

        if (NameError(request.Name) is { } nameError)
        {
            return BadRequest(nameError);
        }

        if (string.IsNullOrWhiteSpace(request.Email))
        {
            return BadRequest("Email é obrigatório");
        }

        // " Ana@X.com " e "ana@x.com" são o mesmo email
        var email = request.Email.Trim().ToLowerInvariant();

        if (email.Length > 254)
        {
            return BadRequest("Email pode ter no máximo 254 caracteres");
        }

        if (!new EmailAddressAttribute().IsValid(email))
        {
            return BadRequest("Email inválido");
        }

        if (string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest("Senha é obrigatória");
        }

        if (request.Password.Length < 6)
        {
            return BadRequest("Senha deve ter pelo menos 6 caracteres");
        }

        // o teto evita que alguém mande uma senha gigante só pra pesar no hash
        if (request.Password.Length > 128)
        {
            return BadRequest("Senha pode ter no máximo 128 caracteres");
        }

        if (!request.Password.Any(char.IsDigit))
        {
            return BadRequest("Senha precisa ter pelo menos um número");
        }

        if (!request.Password.Any(c => !char.IsLetterOrDigit(c) && !char.IsWhiteSpace(c)))
        {
            return BadRequest("Senha precisa ter pelo menos um caractere especial");
        }

        // por último, porque é a única checagem que precisa ir no banco
        if (await _db.Users.AnyAsync(u => u.Email == email))
        {
            return Conflict("Esse email já está cadastrado");
        }

        var user = new User
        {
            Name = request.Name.Trim(),
            Email = email,
        };

        var hasher = new PasswordHasher<User>();
        user.PasswordHash = hasher.HashPassword(user, request.Password);
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        // quem acabou de criar a conta já sai logado
        await SignIn(user);

        return StatusCode(201, ToResponse(user));
    }

    // POST /api/auth/login
    [HttpPost("login")]
    [EnableRateLimiting(AuthSchemes.RateLimitPolicy)]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        if (!await IsHumanAsync(request.CaptchaToken))
        {
            return CaptchaFailed();
        }

        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
        {
            return Unauthorized("E-mail ou senha incorretos");
        }

        var email = request.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);

        // conta criada pelo Google não tem senha: só entra pelo Google
        if (user == null || string.IsNullOrEmpty(user.PasswordHash))
        {
            return Unauthorized("E-mail ou senha incorretos");
        }

        var hasher = new PasswordHasher<User>();
        var result = hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);

        if (result == PasswordVerificationResult.Failed)
        {
            return Unauthorized("E-mail ou senha incorretos");
        }

        await SignIn(user);

        return Ok(ToResponse(user));
    }

    // GET /api/auth/me
    // Lê do banco (e não só do crachá) pra devolver o nome atualizado e pra
    // perceber se a conta foi apagada: nesse caso, encerra a sessão.
    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var user = await _db.Users.FindAsync(User.GetUserId());

        if (user == null)
        {
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Unauthorized();
        }

        return Ok(ToResponse(user));
    }

    // PUT /api/auth/me (por enquanto só o nome; trocar e-mail pediria confirmação por e-mail)
    [Authorize]
    [HttpPut("me")]
    public async Task<IActionResult> UpdateMe(UpdateProfileRequest request)
    {
        if (NameError(request.Name) is { } nameError)
        {
            return BadRequest(nameError);
        }

        var user = await _db.Users.FindAsync(User.GetUserId());
        if (user == null) return Unauthorized();

        user.Name = request.Name.Trim();
        await _db.SaveChangesAsync();

        // o crachá tem o nome antigo: grava um novo no cookie
        await SignIn(user);

        return Ok(ToResponse(user));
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

        var email = result.Principal?.FindFirstValue(ClaimTypes.Email)?.Trim().ToLowerInvariant();
        if (!result.Succeeded || string.IsNullOrEmpty(email))
        {
            return Redirect(FrontendUrl("/login?google=erro"));
        }

        // Já tem conta com esse e-mail (criada com senha ou pelo Google)? Entra nela.
        // O Google só entrega e-mails que a pessoa provou que são dela.
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);

        // primeira vez: cria a conta sem senha (PasswordHash vazio)
        if (user == null)
        {
            var name = result.Principal!.FindFirstValue(ClaimTypes.Name)?.Trim();
            if (string.IsNullOrEmpty(name)) name = email.Split('@')[0];
            if (name.Length > NameMaxLength) name = name[..NameMaxLength];

            user = new User { Name = name, Email = email };
            _db.Users.Add(user);
            await _db.SaveChangesAsync();
        }

        await SignIn(user);

        return Redirect(FrontendUrl("/my-projects"));
    }

    // ---------- ajudantes (private: não são rotas) ----------

    // Monta o crachá do usuário e grava no cookie. Usado no login, no cadastro,
    // no Google e quando o nome muda.
    private async Task SignIn(User user)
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

    // o que a API devolve sobre o usuário (nunca o hash da senha)
    private static object ToResponse(User user) => new { user.Id, user.Name, user.Email };

    private static string? NameError(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) return "Nome é obrigatório";
        if (name.Trim().Length > NameMaxLength) return $"Nome pode ter no máximo {NameMaxLength} caracteres";
        return null;
    }

    private Task<bool> IsHumanAsync(string? captchaToken) =>
        _captcha.IsHumanAsync(captchaToken, HttpContext.Connection.RemoteIpAddress?.ToString());

    // "error": "captcha" deixa o Angular mostrar a mensagem certa
    private BadRequestObjectResult CaptchaFailed() =>
        BadRequest(new { error = "captcha", message = "Confirme que você não é um robô." });

    private string FrontendUrl(string path) =>
        (_config["FrontendUrl"] ?? "http://localhost:4200") + path;
}
