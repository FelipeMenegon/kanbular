using System.Net;
using System.Text;
using Kanbular.Api.Auth;
using Kanbular.Api.Data;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;

namespace Kanbular.Api.Tests.Helpers;

// Sobe a API inteira dentro do teste (sem abrir porta de rede nenhuma), com
// três trocas pra ela não depender de nada de fora:
// 1. o PostgreSQL vira um SQLite num arquivo temporário (um por teste);
// 2. a Cloudflare (captcha) vira uma resposta falsa;
// 3. o ambiente é "Testing", então o user-secrets (com as chaves de verdade) não é lido.
//
// WebApplicationFactory<Program>: a ferramenta do ASP.NET pra isso; Program é o Program.cs.
public class KanbularApiFactory : WebApplicationFactory<Program>
{
    // Num arquivo, e não em memória, pra cada requisição ter a sua conexão, como
    // no PostgreSQL: a conexão ao vivo faz várias requisições ao mesmo tempo, e
    // uma conexão só não aguenta isso.
    // Pooling=False: fecha o arquivo de verdade, senão não dá pra apagar no fim.
    private readonly string _file = Path.Combine(Path.GetTempPath(), $"kanbular-test-{Guid.NewGuid():N}.db");
    private string ConnectionString => $"DataSource={_file};Foreign Keys=True;Pooling=False";

    // false = a "Cloudflare" responde que é um robô
    public bool CaptchaPasses { get; set; } = true;

    // null = confirmação de e-mail desligada, como sem a chave
    public FakeResend? Resend { get; init; }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        // qualquer chave serve: quem responde é o FakeCaptchaHandler abaixo
        builder.UseSetting("Captcha:SecretKey", "chave-de-teste");

        // filtro de conteúdo desligado, mesmo que o computador tenha a chave: teste não chama a OpenAI
        builder.UseSetting(ContentModerator.KeySetting, "");
        builder.UseSetting(EmailSender.KeySetting, Resend is null ? "" : "chave");

        builder.ConfigureServices(services =>
        {
            // tira o PostgreSQL que o Program.cs registrou e põe o SQLite no lugar
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();
            services.AddDbContext<AppDbContext>(options => options.UseSqlite(ConnectionString));

            // esta tarefa roda enquanto a API sobe, antes de as tabelas do SQLite
            // existirem (o que ela faz é testado no OfficialTemplatesTests)
            services.Remove(services.Single(s => s.ImplementationType == typeof(OfficialTemplatesSync)));

            // o CaptchaVerifier continua o mesmo; só a "internet" dele é falsa
            services.AddHttpClient<CaptchaVerifier>()
                .ConfigurePrimaryHttpMessageHandler(() => new FakeCaptchaHandler(this));
            if (Resend is not null)
                services.AddHttpClient<EmailSender>().ConfigurePrimaryHttpMessageHandler(() => Resend);
        });
    }

    // depois que a API sobe, cria as tabelas no SQLite
    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);

        using var scope = host.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.EnsureCreated();

        return host;
    }

    // Um "navegador" novo: cada cliente guarda os próprios cookies, então dois
    // clientes são duas pessoas diferentes. https porque o cookie de sessão é
    // Secure (só viaja em HTTPS).
    public HttpClient CreateBrowser() =>
        CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (!disposing) return;

        try
        {
            File.Delete(_file);
        }
        catch (IOException)
        {
            // alguma conexão ainda fechando: o arquivo fica na pasta temporária
        }
    }

    // HttpMessageHandler: a peça que de fato manda a requisição pela rede.
    // Esta não manda nada: responde na hora o que a Cloudflare responderia.
    private class FakeCaptchaHandler : HttpMessageHandler
    {
        private readonly KanbularApiFactory _factory;

        public FakeCaptchaHandler(KanbularApiFactory factory)
        {
            _factory = factory;
        }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var json = _factory.CaptchaPasses ? """{"success":true}""" : """{"success":false}""";

            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json"),
            });
        }
    }
}
