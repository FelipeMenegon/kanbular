using Kanbular.Api.Entities;
using Kanbular.Api.Rules;

namespace Kanbular.Api.Dtos;

// ---------- o que chega (requests) ----------

// CaptchaToken: o token que o widget do Turnstile entregou no navegador
public record RegisterRequest(string Name, string Email, string Password, string? CaptchaToken = null);
public record LoginRequest(string Email, string Password, string? CaptchaToken = null);

// PUT /api/auth/me: o que dá pra mudar no próprio perfil.
// Campo que não vier (null) fica como está.
// Photo: a imagem como data URL ("data:image/webp;base64,..."); "" = tirar a foto
public record UpdateProfileRequest(
    string Name,
    string? DisplayName = null,
    string? Pronouns = null,
    string? JobTitle = null,
    string? AvatarColor = null,
    string? Photo = null);

// PUT /api/auth/me/password
// CurrentPassword: obrigatória se a conta já tem senha; conta do Google sem
// senha pode criar uma sem ela (a pessoa já provou quem é pelo login)
public record ChangePasswordRequest(string? CurrentPassword, string NewPassword);

// PUT /api/auth/me/email: pede a senha pra confirmar que é mesmo a dona da conta
public record ChangeEmailRequest(string NewEmail, string Password);

// PUT /api/auth/me/terms: a versão dos termos que a pessoa viu e aceitou
public record AcceptTermsRequest(string? Version);

// POST /api/auth/me/email/confirm: o código que chegou por e-mail
public record ConfirmEmailRequest(string? Code);

// DELETE /api/auth/me: confirma a exclusão com a senha (conta com senha) ou
// com o e-mail da conta digitado de novo (conta do Google sem senha)
public record DeleteAccountRequest(string? Password = null, string? Email = null);

// ---------- o que sai (responses) ----------

// o que a API devolve sobre o usuário (nunca o hash da senha).
// HasPassword: o front mostra "Criar senha" em vez de "Trocar senha"
// AvatarColor: "" = a pessoa nunca salvou o avatar
// Photo: a própria foto vem inteira (data URL), porque a lista de "Trocar conta"
// guarda ela no navegador. Pros outros vai só o endereço (ver AvatarResponse).
// NewTerms: os termos mudaram desde que a pessoa aceitou; é a versão nova, pro
// aviso na aba Sistema do sino. null = já aceitou a que está valendo
// ConfirmEmail: falta provar que o e-mail é da pessoa (sempre false sem o Resend configurado)
public record UserResponse(
    int Id,
    string Name,
    string DisplayName,
    string Pronouns,
    string JobTitle,
    string Email,
    bool HasPassword,
    string AvatarColor,
    string? Photo,
    string? NewTerms,
    bool ConfirmEmail)
{
    public static UserResponse From(User user, bool confirmEmail) => new(
        user.Id,
        user.Name,
        user.DisplayName,
        user.Pronouns,
        user.JobTitle,
        user.Email,
        !string.IsNullOrEmpty(user.PasswordHash),
        user.AvatarColor,
        user.Photo is null ? null : $"data:{user.PhotoType};base64,{Convert.ToBase64String(user.Photo)}",
        user.TermsVersion == LegalRules.TermsVersion ? null : LegalRules.TermsVersion,
        confirmEmail);
}

// WaitSeconds: quanto falta pra poder pedir outro código
public record EmailCodeResponse(int WaitSeconds);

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

// login com Google (não vai pro front). PasswordRemoved: a conta tinha uma senha
// criada antes de o e-mail ser provado, e ela deixou de valer
public record GoogleLogin(UserResponse User, bool PasswordRemoved);
