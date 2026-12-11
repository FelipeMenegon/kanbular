using Kanbular.Api.Entities;

namespace Kanbular.Api.Dtos;

// ---------- o que chega (requests) ----------

// CaptchaToken: o token que o widget do Turnstile entregou no navegador
public record RegisterRequest(string Name, string Email, string Password, string? CaptchaToken = null);
public record LoginRequest(string Email, string Password, string? CaptchaToken = null);

// PUT /api/auth/me: o que dá pra mudar no próprio perfil.
// Campo que não vier (null) fica como está.
public record UpdateProfileRequest(
    string Name,
    string? DisplayName = null,
    string? Pronouns = null,
    string? JobTitle = null);

// PUT /api/auth/me/password
// CurrentPassword: obrigatória se a conta já tem senha; conta do Google sem
// senha pode criar uma sem ela (a pessoa já provou quem é pelo login)
public record ChangePasswordRequest(string? CurrentPassword, string NewPassword);

// PUT /api/auth/me/email: pede a senha pra confirmar que é mesmo a dona da conta
public record ChangeEmailRequest(string NewEmail, string Password);

// DELETE /api/auth/me: confirma a exclusão com a senha (conta com senha) ou
// com o e-mail da conta digitado de novo (conta do Google sem senha)
public record DeleteAccountRequest(string? Password = null, string? Email = null);

// ---------- o que sai (responses) ----------

// o que a API devolve sobre o usuário (nunca o hash da senha).
// HasPassword: o front mostra "Criar senha" em vez de "Trocar senha"
public record UserResponse(
    int Id,
    string Name,
    string DisplayName,
    string Pronouns,
    string JobTitle,
    string Email,
    bool HasPassword)
{
    public static UserResponse From(User user) => new(
        user.Id,
        user.Name,
        user.DisplayName,
        user.Pronouns,
        user.JobTitle,
        user.Email,
        !string.IsNullOrEmpty(user.PasswordHash));
}

// uma sessão conectada (GET /api/auth/me/sessions).
// UserAgent vai cru: o Angular transforma em "Chrome no Windows".
public record SessionResponse(Guid Id, string UserAgent, DateTime CreatedAt, DateTime LastSeenAt, bool Current)
{
    public static SessionResponse From(UserSession session, Guid currentSessionId) => new(
        session.Id,
        session.UserAgent,
        session.CreatedAt,
        session.LastSeenAt,
        session.Id == currentSessionId);
}
