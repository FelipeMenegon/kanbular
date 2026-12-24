using System.Globalization;
using System.Threading.RateLimiting;
using Kanbular.Api.Admin;
using Kanbular.Api.Auth;
using Kanbular.Api.Data;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Localization;
using Kanbular.Api.Realtime;
using Kanbular.Api.Rules;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Localization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// "dotnet run -- painel": cria o endereço e a senha do painel e termina aqui
if (args is [AdminSetup.Command])
{
    AdminSetup.Run(builder.Configuration, builder.Environment);
    return;
}

// Esconde o cabeçalho "Server: Kestrel" das respostas: é uma pista a menos
// sobre a tecnologia por baixo pra quem fica procurando falha conhecida.
builder.WebHost.ConfigureKestrel(options =>
{
    options.AddServerHeader = false;

    // Tamanho máximo de um pedido. Sobra pra qualquer tela; só o envio de arquivos
    // aceita mais (ver AttachmentsController). O padrão seria 30 MB.
    options.Limits.MaxRequestBodySize = 1024 * 1024;
});

// avisa no Discord ou no Slack quando dá um erro inesperado (opcional)
if (builder.Configuration[ErrorAlerts.UrlSetting] is { Length: > 0 } alertsUrl)
{
    builder.Logging.AddProvider(new ErrorAlerts(alertsUrl));
}

// endereço do Angular: pra onde o login com Google volta e quem o CORS libera
var frontendUrl = builder.Configuration["FrontendUrl"] ?? "http://localhost:4200";

builder.Services.AddControllers()
    .AddJsonOptions(options => options.JsonSerializerOptions.Converters.Add(new CleanTextConverter()));

// As respostas em JSON saem comprimidas: um quadro grande encolhe umas 10 vezes.
// (Imagem e PDF não: já são comprimidos por dentro.)
builder.Services.AddResponseCompression(options => options.EnableForHttps = true);

// As chaves que criptografam os cookies. Em produção ficam numa pasta fixa, senão
// cada publicação criaria outras e deslogaria todo mundo.
if (builder.Configuration[ProductionChecks.KeysPathSetting] is { Length: > 0 } keysPath)
{
    builder.Services.AddDataProtection()
        .SetApplicationName("kanbular")
        .PersistKeysToFileSystem(new DirectoryInfo(keysPath));
}

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Default")));

// Services: as regras do app. AddScoped = um objeto novo por requisição,
// o mesmo tempo de vida do AppDbContext que eles usam.
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<SessionService>();
builder.Services.AddScoped<EmailConfirmationService>();
builder.Services.AddScoped<ProjectService>();
builder.Services.AddScoped<TaskService>();
builder.Services.AddScoped<AttachmentService>();
builder.Services.AddScoped<CommentService>();
builder.Services.AddScoped<CollaborationService>();
builder.Services.AddScoped<ProjectInviteService>();
builder.Services.AddScoped<ActivityService>();
builder.Services.AddScoped<TemplateService>();
builder.Services.AddScoped<DataExportService>();
builder.Services.AddHostedService<ActivityCleanup>();
builder.Services.AddHostedService<OfficialTemplatesSync>();

builder.Services.AddSingleton(TimeProvider.System);

// senhas erradas por conta: na memória, uma lista só pro servidor inteiro
builder.Services.AddSingleton<LoginAttempts>();
builder.Services.AddSingleton<KnownDevices>();
builder.Services.AddSingleton<EmailCodes>();

// Painel de administração (ver a pasta Admin)
builder.Services.AddHttpContextAccessor();
builder.Services.AddSingleton<AdminPanel>();
builder.Services.AddScoped<AdminService>();

// Ao vivo (ver a pasta Realtime). AddSingleton = um objeto só pro servidor
// inteiro: o PresenceTracker precisa lembrar de todas as conexões.
builder.Services.AddSingleton<PresenceTracker>();
builder.Services.AddSingleton<IBoardNotifier, BoardNotifier>();
builder.Services.AddSingleton<HubLimits>();
builder.Services.AddSignalR(options =>
{
    options.AddFilter<HubLimits>();

    // o front só manda pedidos minúsculos ("abri o quadro 5")
    options.MaximumReceiveMessageSize = 4 * 1024;
});

// quem faz o hash das senhas (o AuthService recebe pronto pelo construtor)
builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();

// Erros: qualquer exceção vira uma resposta no formato ProblemDetails
// (ver Errors/GlobalExceptionHandler.cs)
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("Angular", policy =>
        policy.WithOrigins(frontendUrl)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials());
});

// captcha: o CaptchaVerifier pergunta à Cloudflare se o token do Turnstile é
// de uma pessoa. AddHttpClient dá a ele um HttpClient pronto pra isso.
builder.Services.AddHttpClient<CaptchaVerifier>(http => http.Timeout = CaptchaVerifier.Timeout);

// filtro de conteúdo pesado: pergunta à OpenAI (sem a chave, fica desligado)
builder.Services.AddHttpClient<ContentModerator>(http => http.Timeout = ContentModerator.ImageTimeout);

// e-mails: saem pelo Resend (sem a chave, fica desligado e ninguém precisa confirmar)
builder.Services.AddHttpClient<EmailSender>(http => http.Timeout = EmailSender.Timeout);

// Limite de tentativas: cada endereço (IP) pode tentar entrar ou criar conta
// 20 vezes por minuto. A 21ª recebe 429 ("Too Many Requests"). Folga pra um
// escritório inteiro, que divide o mesmo endereço; quem insiste numa conta só para
// antes, no limite por conta (LoginAttempts).
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    // Quem está pedindo: a conta ou, sem login, o endereço
    static string PersonOf(HttpContext context) => context.User.Identity?.IsAuthenticated == true
        ? $"conta {context.User.GetUserId()}"
        : $"ip {context.Connection.RemoteIpAddress}";

    // Vale pra API toda: por minuto, cada pessoa pode fazer 240 mudanças e 600
    // leituras. Ninguém chega nisso usando a tela; um script, sim.
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
    {
        var method = context.Request.Method;
        if (HttpMethods.IsOptions(method)) return RateLimitPartition.GetNoLimiter("");

        var reading = HttpMethods.IsGet(method) || HttpMethods.IsHead(method);
        return RateLimitPartition.GetFixedWindowLimiter(
            (reading ? "ler " : "mudar ") + PersonOf(context),
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = reading ? 600 : 240,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
            });
    });

    // Baixar anexos: cada um ocupa até 5 MB da memória do servidor enquanto sai
    options.AddPolicy(AttachmentRules.RateLimitPolicy, context =>
        RateLimitPartition.GetFixedWindowLimiter(PersonOf(context), _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 200,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0,
        }));

    options.AddPolicy(DataExportService.RateLimitPolicy, context =>
        RateLimitPartition.GetFixedWindowLimiter(PersonOf(context), _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = DataExportService.MaxPerHour,
            Window = TimeSpan.FromHours(1),
            QueueLimit = 0,
        }));

    options.AddPolicy(AuthSchemes.RateLimitPolicy, context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "desconhecido",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 20,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
            }));

    // Códigos de colaboração: 20 por minuto por endereço. Folga pra quem erra
    // a digitação, mas inviável pra testar os ~850 bilhões de códigos.
    options.AddPolicy(CollabRules.RateLimitPolicy, context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "desconhecido",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 20,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
            }));

    // Marketplace: publicar, usar e comentar, 20 por minuto por endereço. Sobra
    // pra uma pessoa e atrapalha um robô que queira encher a página de spam.
    options.AddPolicy(TemplateRules.RateLimitPolicy, context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "desconhecido",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 20,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
            }));
});

var authentication = builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "kanbular_session";
        options.Cookie.HttpOnly = true;
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
        options.ExpireTimeSpan = SessionService.Lifetime;
        options.SlidingExpiration = true;

        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = 401;
            return Task.CompletedTask;
        };

        // Roda em toda requisição que chega com o cookie, logo depois de ele
        // ser decifrado: confere se a sessão do crachá ainda está na tabela.
        // Se foi encerrada (em "Gerenciar conta" ou trocando a senha), o
        // cookie deixa de valer e é apagado: a requisição segue como anônima
        // e as rotas com [Authorize] respondem 401.
        options.Events.OnValidatePrincipal = async context =>
        {
            var principal = context.Principal;
            var sessionId = principal?.GetSessionId();
            var sessions = context.HttpContext.RequestServices.GetRequiredService<SessionService>();

            // sessionId null = cookie de antes das sessões existirem: pede login de novo
            var valid = principal is not null && sessionId is not null &&
                await sessions.ValidateAsync(principal.GetUserId(), sessionId.Value);

            if (!valid)
            {
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            }
        };
    })
    // cookie de passagem do login com Google: guarda por alguns minutos o que
    // o Google respondeu, até o AuthController criar a sessão de verdade
    .AddCookie(AuthSchemes.External, options =>
    {
        options.Cookie.Name = "kanbular_external";
        options.Cookie.HttpOnly = true;
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
        options.ExpireTimeSpan = TimeSpan.FromMinutes(5);
    });

// Login com Google: só liga se o Client ID e o Client Secret existirem.
// Eles NUNCA entram no git (o repositório é público): ficam no user-secrets
// em desenvolvimento e em variáveis de ambiente no servidor.
var googleClientId = builder.Configuration["Authentication:Google:ClientId"];
var googleClientSecret = builder.Configuration["Authentication:Google:ClientSecret"];

if (!string.IsNullOrEmpty(googleClientId) && !string.IsNullOrEmpty(googleClientSecret))
{
    authentication.AddGoogle(options =>
    {
        options.ClientId = googleClientId;
        options.ClientSecret = googleClientSecret;

        // o resultado vai pro cookie de passagem, não direto pra sessão
        options.SignInScheme = AuthSchemes.External;

        // traz também se o e-mail foi confirmado (por padrão esse campo é ignorado)
        options.ClaimActions.MapJsonKey(UserClaims.EmailVerified, "email_verified");

        // endereço pra onde o Google devolve a pessoa (cadastre no Google Cloud:
        // https://localhost:7287/api/auth/google/callback)
        options.CallbackPath = "/api/auth/google/callback";

        // a pessoa cancelou no Google ou algo falhou: volta pro login com aviso
        options.Events.OnRemoteFailure = context =>
        {
            context.Response.Redirect($"{frontendUrl}/login?google=erro");
            context.HandleResponse();
            return Task.CompletedTask;
        };
    });
}

builder.Services.AddOpenApi();

var app = builder.Build();

// "dotnet Kanbular.Api.dll migrar": deixa as tabelas do banco na versão deste
// código e termina. No servidor roda antes de cada publicação (docker-compose.prod.yml).
if (args is ["migrar"])
{
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
    return;
}

if (app.Environment.IsProduction() && ProductionChecks.Problems(app.Configuration) is { Count: > 0 } problems)
{
    app.Logger.LogCritical("A API não subiu porque falta configurar:\n- {Problems}", string.Join("\n- ", problems));
    Environment.ExitCode = 1;
    return;
}

if (app.Environment.IsProduction() && string.IsNullOrWhiteSpace(app.Configuration[ContentModerator.KeySetting]))
{
    app.Logger.LogWarning("{Setting} não configurada: o filtro de conteúdo está desligado.", ContentModerator.KeySetting);
}

if (app.Environment.IsProduction() && string.IsNullOrWhiteSpace(app.Configuration[EmailSender.KeySetting]))
{
    app.Logger.LogWarning("{Setting} não configurada: a confirmação de e-mail está desligada.", EmailSender.KeySetting);
}
else if (app.Environment.IsProduction() && string.IsNullOrWhiteSpace(app.Configuration[EmailSender.FromSetting]))
{
    app.Logger.LogWarning("{Setting} não configurado: o Resend só entrega os e-mails pra dona da conta de lá.", EmailSender.FromSetting);
}

// O idioma das mensagens (ver Localization/Texts.cs): o ?lang= da URL ou o cabeçalho
// Accept-Language, que o front manda com o idioma do site. Só o idioma dos textos muda; os
// números e as datas seguem o servidor. Antes do tratador de erros: é ele que escreve a
// maioria das mensagens.
CultureInfo.DefaultThreadCurrentUICulture = CultureInfo.GetCultureInfo(Texts.DefaultLanguage);
app.UseRequestLocalization(options =>
{
    options.DefaultRequestCulture = new RequestCulture(CultureInfo.CurrentCulture, CultureInfo.GetCultureInfo(Texts.DefaultLanguage));
    options.SupportedCultures = null;
    options.AddSupportedUICultures(Texts.Languages);
    options.RequestCultureProviders =
    [
        new QueryStringRequestCultureProvider { QueryStringKey = "lang", UIQueryStringKey = "lang" },
        new AcceptLanguageHeaderRequestCultureProvider(),
    ];
});

// logo no começo: assim ele pega o erro de qualquer etapa que vem depois
app.UseExceptionHandler();

// Cabeçalhos de segurança em TODA resposta. Um "middleware" é um passo no meio
// do caminho da requisição: roda antes dela chegar no controller e pode mexer
// na resposta. Aqui ele só carimba uns avisos pro navegador:
//   X-Content-Type-Options: nosniff -> respeite o tipo que eu declaro, não fique
//       "adivinhando" (não rode um arquivo como se fosse HTML).
//   X-Frame-Options: DENY -> ninguém pode embutir esta API num <iframe> escondido
//       pra enganar cliques (ataque chamado clickjacking).
//   Referrer-Policy: no-referrer -> as URLs da API não vazam pra outros sites.
//   Content-Security-Policy -> a API só devolve JSON e arquivos, nunca página com
//       script: 'none' manda o navegador não executar nada e não deixar embutir.
// OnStarting: carimba só na hora de enviar. Antes disso, o tratador de erros
// limparia os cabeçalhos e as respostas de erro sairiam sem eles.
app.Use(async (context, next) =>
{
    context.Response.OnStarting(() =>
    {
        var headers = context.Response.Headers;
        headers.XContentTypeOptions = "nosniff";
        headers.XFrameOptions = "DENY";
        headers["Referrer-Policy"] = "no-referrer";
        headers.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'";
        return Task.CompletedTask;
    });
    await next();
});

// O caractere nulo no endereço (?q=%00) nunca vem da tela, e o PostgreSQL recusa:
// 400 em vez de um erro 500 (e de um alerta à toa). No corpo em JSON, quem tira é
// o CleanTextConverter.
app.Use((context, next) => context.Request.QueryString.Value?.Contains("%00") == true
    ? throw new BadHttpRequestException("Caractere nulo no endereço")
    : next(context));

// HSTS: avisa o navegador "deste site, só aceite HTTPS pelos próximos meses".
// Só em produção: em desenvolvimento atrapalharia o http://localhost.
if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.UseResponseCompression();

app.UseCors("Angular");

// O CORS não vale pra WebSocket: sem esta lista, outro site poderia tentar abrir
// a conexão ao vivo em nome de quem está logado.
var webSockets = new WebSocketOptions();
webSockets.AllowedOrigins.Add(frontendUrl);
app.UseWebSockets(webSockets);

app.UseAuthentication();

// depois do login: o limite de mudanças é por pessoa
app.UseRateLimiter();

app.UseAuthorization();

app.MapControllers();

// GET /api/health: a API está de pé e enxerga o banco? O Docker pergunta de tempos
// em tempos, e um serviço de monitoramento também pode
app.MapGet("/api/health", async (AppDbContext db) =>
    await db.Database.CanConnectAsync() ? Results.Ok("ok") : Results.StatusCode(StatusCodes.Status503ServiceUnavailable));

// CloseOnAuthenticationExpiration: quando o cookie vence, a conexão cai junto
app.MapHub<BoardHub>("/api/hub", options => options.CloseOnAuthenticationExpiration = true);

app.Run();
