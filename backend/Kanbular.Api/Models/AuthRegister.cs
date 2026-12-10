namespace Kanbular.Api.Models;

// CaptchaToken: o token que o widget do Turnstile entregou no navegador
public record RegisterRequest(string Name, string Email, string Password, string? CaptchaToken = null);
public record LoginRequest(string Email, string Password, string? CaptchaToken = null);

// PUT /api/auth/me: o que dá pra mudar no próprio perfil
public record UpdateProfileRequest(string Name);