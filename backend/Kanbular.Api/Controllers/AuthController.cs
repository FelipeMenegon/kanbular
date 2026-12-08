using Kanbular.Api.Data;
using Kanbular.Api.Models;
using Microsoft.AspNetCore.Mvc;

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

        if (string.IsNullOrWhiteSpace(request.Email))
        {
            return BadRequest("Email é obrigatório");
        }

        if (string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest("Senha é obrigatória");
        }

        if (request.Password.Length < 6)
        {
            return BadRequest("Senha deve ter pelo menos 6 caracteres");
        }

        if (!request.Password.Any(char.IsDigit))
        {
            return BadRequest("Senha precisa ter pelo menos um número");
        }

        if (!request.Password.Any(c => !char.IsLetterOrDigit(c) && !char.IsWhiteSpace(c)))
        {
            return BadRequest("Senha precisa ter pelo menos um caractere especial");
        }

        return Ok($"Recebi o cadastro de {request.Email}");
    }
}