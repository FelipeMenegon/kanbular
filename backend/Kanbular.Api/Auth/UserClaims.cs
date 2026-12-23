using System.Security.Claims;

namespace Kanbular.Api.Auth;

// "this" no primeiro parâmetro cria um método de extensão: dá pra chamar
// User.GetUserId() nos controllers como se o método fosse do próprio User.
public static class UserClaims
{
    // nome da linha do crachá com o id da sessão (ver SessionService)
    public const string SessionId = "sid";

    // o Google diz se a pessoa provou que o e-mail é dela ("true" ou "false")
    public const string EmailVerified = "email_verified";

    // o id do usuário logado, lido do crachá (claim NameIdentifier) que o
    // AuthController gravou no cookie. Só funciona em rota com [Authorize].
    public static int GetUserId(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);

    // o id da sessão deste navegador; null em cookie antigo, de antes das sessões
    public static Guid? GetSessionId(this ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirstValue(SessionId), out var id) ? id : null;
}
