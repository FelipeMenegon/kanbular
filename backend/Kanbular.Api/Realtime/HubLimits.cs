using System.Threading.RateLimiting;
using Kanbular.Api.Auth;
using Microsoft.AspNetCore.SignalR;

namespace Kanbular.Api.Realtime;

// O limite de pedidos da conexão ao vivo. O do Program.cs só enxerga pedidos HTTP:
// depois que a conexão abre, o que passa por ela não conta lá. Sem este, um script
// avisando "estou arrastando" sem parar inundaria a tela de todo mundo no quadro.
public sealed class HubLimits : IHubFilter, IDisposable
{
    public const int PerMinute = 300; // por pessoa, somando as abas

    private readonly PartitionedRateLimiter<int> _limiter = PartitionedRateLimiter.Create<int, int>(userId =>
        RateLimitPartition.GetFixedWindowLimiter(userId, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = PerMinute,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0,
        }));

    public async ValueTask<object?> InvokeMethodAsync(
        HubInvocationContext context, Func<HubInvocationContext, ValueTask<object?>> next)
    {
        using var lease = _limiter.AttemptAcquire(context.Context.User!.GetUserId());
        if (!lease.IsAcquired) throw new HubException(T("Muitos pedidos seguidos. Espere um minuto."));
        return await next(context);
    }

    public void Dispose() => _limiter.Dispose();
}
