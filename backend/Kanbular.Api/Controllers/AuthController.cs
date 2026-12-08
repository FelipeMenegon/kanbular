using System.ComponentModel.DataAnnotations;
using Kanbular.Api.Data;
using Kanbular.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Identity;

namespace Kanbular.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;

    public AuthController(AppDbContext db)
    {
        _db = db;
    }

    // POST /api/auth/register
    [HttpPost("register")]
    public IActionResult Register(RegisterRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest("Nome é obrigatório");
        }

        if (request.Name.Trim().Length > 80)
        {
            return BadRequest("Nome pode ter no máximo 80 caracteres");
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
        if (_db.Users.Any(u => u.Email == email))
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
        _db.SaveChanges();

        return StatusCode(201, new { user.Id, user.Name, user.Email });
    }

    // POST /api/auth/login
    [HttpPost("login")]
    public IActionResult Login(LoginRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
        {
            return Unauthorized("E-mail ou senha incorretos");
        }

        var email = request.Email.Trim().ToLowerInvariant();
        var user = _db.Users.FirstOrDefault(u => u.Email == email);

        if (user == null)
        {
            return Unauthorized("E-mail ou senha incorretos");
        }

        var hasher = new PasswordHasher<User>();
        var result = hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);

        if (result == PasswordVerificationResult.Failed)
        {
            return Unauthorized("E-mail ou senha incorretos");
        }

        return Ok(new { user.Id, user.Name, user.Email });
    }
}