using System.Security.Claims;

namespace Kanbular.Api.Auth;

// "this" no primeiro parâmetro cria um método de extensão: dá pra chamar
// User.GetUserId() nos controllers como se o método fosse do próprio User.
public static class UserClaims
{
    // o id do usuário logado, lido do crachá (claim NameIdentifier) que o
    // AuthController gravou no cookie. Só funciona em rota com [Authorize].
    public static int GetUserId(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
