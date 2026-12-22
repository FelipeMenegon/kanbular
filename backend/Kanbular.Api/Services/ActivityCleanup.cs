using Kanbular.Api.Data;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Apaga as notificações antigas, uma vez por dia. BackgroundService: roda
// sozinho enquanto a API estiver de pé, sem ninguém chamar.
public class ActivityCleanup : BackgroundService
{
    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<ActivityCleanup> _logger;

    public ActivityCleanup(IServiceScopeFactory scopes, ILogger<ActivityCleanup> logger)
    {
        _scopes = scopes;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            // espera a API terminar de subir
            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);

            using var timer = new PeriodicTimer(TimeSpan.FromDays(1));
            do await CleanAsync(stoppingToken);
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException)
        {
            // a API está desligando
        }
    }

    private async Task CleanAsync(CancellationToken stoppingToken)
    {
        try
        {
            // o AppDbContext vale por requisição; fora de uma, cria-se um escopo pra ele
            using var scope = _scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var limit = DateTime.UtcNow - ActivityRules.KeepFor;
            var deleted = await db.Activities.Where(a => a.CreatedAt < limit).ExecuteDeleteAsync(stoppingToken);
            if (deleted > 0) _logger.LogInformation("{Count} notificações antigas apagadas", deleted);
        }
        catch (Exception error) when (error is not OperationCanceledException)
        {
            _logger.LogError(error, "Não deu pra apagar as notificações antigas; tenta de novo amanhã");
        }
    }
}
