using System.Security.Claims;
using Kanbular.Api.Auth;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Kanbular.Api.Admin;

// O porteiro do painel. Fica na classe do AdminController, então vale pra toda
// rota dele, inclusive as que ainda vão ser criadas.
//
// 1. O endereço secreto tem que vir no cabeçalho X-Panel. Errou: 404, como se a
//    rota não existisse. Vem num cabeçalho, e não na URL, por dois motivos: não
//    fica gravado nos logs, e outro site não consegue mandar esse cabeçalho em
//    nome do administrador (ataque CSRF).
// 2. Tem que estar logado no site com a conta do dono (a nº 1). Qualquer outra
//    pessoa recebe o mesmo 404: nem chega a ver o pedido de senha.
// 3. Tem que ter entrado com a senha do painel: senão, 401. Só escapa quem tem
//    [PanelOpen].
//
// As três são conferidas em toda chamada: saiu do site, o painel fecha junto.
[AttributeUsage(AttributeTargets.Class)]
public class PanelOnlyAttribute : Attribute, IAuthorizationFilter
{
    public const string Header = "X-Panel";
    public const string Cookie = "kanbular_panel";

    public void OnAuthorization(AuthorizationFilterContext context)
    {
        var http = context.HttpContext;
        var panel = http.RequestServices.GetRequiredService<AdminPanel>();

        // nada daqui pode ficar guardado no navegador ou no caminho
        http.Response.Headers.CacheControl = "no-store";

        if (!panel.IsPath(http.Request.Headers[Header]) || !IsOwner(http.User))
        {
            context.Result = new ContentResult { StatusCode = StatusCodes.Status404NotFound };
            return;
        }

        var open = context.ActionDescriptor.EndpointMetadata.OfType<PanelOpenAttribute>().Any();
        if (!open && !panel.IsSignedIn(http.Request.Cookies[Cookie]))
            context.Result = new ContentResult { StatusCode = StatusCodes.Status401Unauthorized };
    }

    private static bool IsOwner(ClaimsPrincipal user) =>
        user.Identity?.IsAuthenticated == true && user.GetUserId() == AdminPanel.OwnerId;
}

// rota do painel que funciona antes de entrar (só o login e o "já entrei?")
[AttributeUsage(AttributeTargets.Method)]
public class PanelOpenAttribute : Attribute;
