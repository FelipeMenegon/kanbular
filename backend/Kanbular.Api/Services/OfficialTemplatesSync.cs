namespace Kanbular.Api.Services;

// Quando a API sobe, publica no Marketplace os templates oficiais que estiverem
// faltando ou diferentes do catálogo (OfficialTemplates). Roda por trás: um erro
// aqui, como a migration que ainda não rodou, não impede o app de abrir.
public class OfficialTemplatesSync : BackgroundService
{
    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<OfficialTemplatesSync> _logger;

    public OfficialTemplatesSync(IServiceScopeFactory scopes, ILogger<OfficialTemplatesSync> logger)
    {
        _scopes = scopes;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            using var scope = _scopes.CreateScope();
            await scope.ServiceProvider.GetRequiredService<TemplateService>().SyncOfficialsAsync(OfficialTemplates.All);
        }
        catch (Exception error)
        {
            _logger.LogError(error, "Não deu pra publicar os templates oficiais; tenta de novo quando a API reiniciar");
        }
    }
}
