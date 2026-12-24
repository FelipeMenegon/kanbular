using Kanbular.Api.Errors;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Kanbular.Api.Auth;

// Só pra quem confirmou o e-mail. Fica no que chega a outras pessoas (publicar e comentar
// no Marketplace, mandar convite): dificulta criar contas falsas pra incomodar os outros.
[AttributeUsage(AttributeTargets.Method)]
public class ConfirmedEmailOnlyAttribute : Attribute, IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var http = context.HttpContext;
        var confirmation = http.RequestServices.GetRequiredService<EmailConfirmationService>();

        if (await confirmation.IsPendingAsync(http.User.GetUserId()))
            throw new ForbiddenException(T("Confirme o seu e-mail para fazer isso. O aviso está no sino, na aba Sistema."));

        await next();
    }
}
