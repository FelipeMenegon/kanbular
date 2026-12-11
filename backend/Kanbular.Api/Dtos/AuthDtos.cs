using Kanbular.Api.Entities;

namespace Kanbular.Api.Dtos;

// ---------- o que chega (requests) ----------

// CaptchaToken: o token que o widget do Turnstile entregou no navegador
public record RegisterRequest(string Name, string Email, string Password, string? CaptchaToken = null);
public record LoginRequest(string Email, string Password, string? CaptchaToken = null);

// PUT /api/auth/me: o que dá pra mudar no próprio perfil
public record UpdateProfileRequest(string Name);

// ---------- o que sai (responses) ----------

// o que a API devolve sobre o usuário (nunca o hash da senha)
public record UserResponse(int Id, string Name, string Email)
{
    public static UserResponse From(User user) => new(user.Id, user.Name, user.Email);
}
