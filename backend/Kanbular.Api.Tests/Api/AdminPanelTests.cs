using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Kanbular.Api.Admin;
using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Mvc.Testing.Handlers;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Kanbular.Api.Tests.Api;

// O painel de administração visto por quem tenta invadir, e depois por quem pode
// entrar. O endereço e a senha daqui só existem dentro do teste.
public class AdminPanelTests
{
    private const string PanelPath = "sala-de-teste-123";
    private const string Password = "senha-do-painel-de-teste";
    private static readonly string PasswordHash = AdminPanel.HashPassword(Password);

    private class Clock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = DateTimeOffset.UtcNow;
        public override DateTimeOffset GetUtcNow() => Now;
    }

    // A API com o painel ligado e a conta do dono (a primeira) já criada
    private sealed class PanelApi : IDisposable
    {
        private static readonly Uri Site = new("https://localhost");

        private readonly KanbularApiFactory _factory = new();
        private readonly WebApplicationFactory<Program> _api;
        private Cookie? _ownerCookie;

        private PanelApi(Clock? clock, string path)
        {
            _api = _factory.WithWebHostBuilder(builder =>
            {
                builder.UseSetting(AdminPanel.PathSetting, path);
                builder.UseSetting(AdminPanel.PasswordSetting, PasswordHash);
                if (clock is null) return;
                builder.ConfigureServices(services =>
                {
                    services.RemoveAll<TimeProvider>();
                    services.AddSingleton<TimeProvider>(clock);
                });
            });
        }

        public static async Task<PanelApi> StartAsync(Clock? clock = null, string path = PanelPath)
        {
            var api = new PanelApi(clock, path);
            var cookies = new CookieContainer();
            var owner = await RegisterAsync(api.Create(cookies, null), "dono@kanbular.dev");
            Assert.Equal(AdminPanel.OwnerId, owner.Id);
            api._ownerCookie = Assert.Single(cookies.GetCookies(Site));
            return api;
        }

        public IServiceProvider Services => _api.Services;

        // alguém que não está logado no site
        public HttpClient Browser(string? key = PanelPath, string? panelCookie = null) =>
            Create(WithPanel(new CookieContainer(), panelCookie), key);

        // o dono, logado no site, que ainda não digitou a senha do painel
        public HttpClient Owner(string? key = PanelPath, string? panelCookie = null)
        {
            var cookies = new CookieContainer();
            cookies.Add(new Cookie(_ownerCookie!.Name, _ownerCookie.Value, "/", "localhost"));
            return Create(WithPanel(cookies, panelCookie), key);
        }

        private static CookieContainer WithPanel(CookieContainer cookies, string? value)
        {
            if (value is not null) cookies.Add(new Cookie(PanelOnlyAttribute.Cookie, value, "/api/panel", "localhost"));
            return cookies;
        }

        private HttpClient Create(CookieContainer cookies, string? key)
        {
            var client = _api.CreateDefaultClient(Site, new CookieContainerHandler(cookies));
            if (key is not null) client.DefaultRequestHeaders.Add(PanelOnlyAttribute.Header, key);
            return client;
        }

        public void Dispose()
        {
            _api.Dispose();
            _factory.Dispose();
        }
    }

    private static Task<HttpResponseMessage> LoginAsync(HttpClient browser, string? password = Password) =>
        browser.PostAsJsonAsync("/api/panel/login", new PanelLoginRequest(password));

    private static async Task<HttpClient> AdminAsync(PanelApi api)
    {
        var browser = api.Owner();
        Assert.Equal(HttpStatusCode.NoContent, (await LoginAsync(browser)).StatusCode);
        return browser;
    }

    private static async Task<UserResponse> RegisterAsync(HttpClient browser, string email)
    {
        var response = await browser.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Ana", email, "senha123!", CaptchaToken: "token"));
        return (await response.Content.ReadFromJsonAsync<UserResponse>(JsonSerializerOptions.Web))!;
    }

    private static Task<HttpResponseMessage> SiteLoginAsync(HttpClient browser, string email, string password) =>
        browser.PostAsJsonAsync("/api/auth/login", new LoginRequest(email, password, CaptchaToken: "token"));

    // toda rota do painel que existe no código: uma rota nova entra aqui sozinha
    private static List<(HttpMethod Method, string Url)> Routes(PanelApi api) =>
        api.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Where(e => e.RoutePattern.RawText!.StartsWith("api/panel"))
            .Select(e => (
                new HttpMethod(e.Metadata.GetMetadata<HttpMethodMetadata>()!.HttpMethods.Single()),
                "/" + e.RoutePattern.RawText!.Replace("{id:int}", "1")))
            .ToList();

    private static Task<HttpResponseMessage> CallAsync(HttpClient browser, HttpMethod method, string url)
    {
        var request = new HttpRequestMessage(method, url);
        if (method != HttpMethod.Get) request.Content = JsonContent.Create(new { });
        return browser.SendAsync(request);
    }

    // ---------- tentando invadir ----------

    [Fact]
    public async Task Without_configuration_the_panel_does_not_exist()
    {
        using var factory = new KanbularApiFactory();

        foreach (var key in new[] { null, "", PanelPath })
        {
            var browser = factory.CreateBrowser();
            await RegisterAsync(browser, $"{Guid.NewGuid():N}@kanbular.dev");
            if (key is not null) browser.DefaultRequestHeaders.Add(PanelOnlyAttribute.Header, key);
            var response = await browser.GetAsync("/api/panel");
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        }
    }

    // um endereço curto ("admin") seria fácil de adivinhar: o painel nem liga
    [Fact]
    public async Task A_guessable_path_keeps_the_panel_off()
    {
        using var api = await PanelApi.StartAsync(path: "admin");

        Assert.Equal(HttpStatusCode.NotFound, (await api.Owner("admin").GetAsync("/api/panel")).StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("admin")]
    [InlineData("sala-de-teste-124")]
    [InlineData("SALA-DE-TESTE-123")]
    [InlineData("sala-de-teste-123, sala-de-teste-123")]
    public async Task Without_the_secret_path_every_route_is_a_404_even_with_the_right_password(string? key)
    {
        using var api = await PanelApi.StartAsync();
        var browser = api.Owner(key);

        var routes = Routes(api);
        Assert.True(routes.Count >= 12);
        foreach (var (method, url) in routes)
        {
            var response = await CallAsync(browser, method, url);
            Assert.True(response.StatusCode == HttpStatusCode.NotFound, $"{method} {url}: {response.StatusCode}");
        }

        Assert.Equal(HttpStatusCode.NotFound, (await LoginAsync(browser)).StatusCode);
    }

    // o dono logado no site, sem ter digitado a senha do painel
    [Fact]
    public async Task Without_the_panel_session_every_route_is_closed()
    {
        using var api = await PanelApi.StartAsync();
        var browser = api.Owner();

        foreach (var (method, url) in Routes(api).Where(r => r is not ({ Method: "GET" }, "/api/panel")))
        {
            var response = await CallAsync(browser, method, url);
            Assert.True(response.StatusCode == HttpStatusCode.Unauthorized, $"{method} {url}: {response.StatusCode}");
        }

        Assert.False((await browser.GetFromJsonAsync<PanelStatus>("/api/panel"))!.SignedIn);
        Assert.Equal(HttpStatusCode.OK, (await browser.GetAsync("/api/auth/me")).StatusCode);
    }

    [Theory]
    [InlineData("")]
    [InlineData("0000000000000000000000000000000000000000000000000000000000000000")]
    [InlineData("' OR 1=1 --")]
    public async Task A_made_up_cookie_does_not_open_the_panel(string cookie)
    {
        using var api = await PanelApi.StartAsync();
        await AdminAsync(api);

        var response = await api.Owner(panelCookie: cookie).GetAsync("/api/panel/users");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task After_five_wrong_passwords_even_the_right_one_waits_15_minutes()
    {
        var clock = new Clock();
        using var api = await PanelApi.StartAsync(clock);

        // cada tentativa de um "navegador" diferente: trocar de lugar não adianta
        for (var i = 0; i < AdminPanel.MaxAttempts; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, (await LoginAsync(api.Owner(), "errada")).StatusCode);

        Assert.Equal(HttpStatusCode.TooManyRequests, (await LoginAsync(api.Owner())).StatusCode);

        clock.Now += AdminPanel.LockTime;
        Assert.Equal(HttpStatusCode.NoContent, (await LoginAsync(api.Owner())).StatusCode);
    }

    [Fact]
    public async Task Trying_many_passwords_at_once_does_not_get_around_the_limit()
    {
        using var api = await PanelApi.StartAsync();
        var browser = api.Owner();

        var answers = await Task.WhenAll(Enumerable.Range(0, 40).Select(_ => LoginAsync(browser, "errada")));

        Assert.Equal(AdminPanel.MaxAttempts, answers.Count(a => a.StatusCode == HttpStatusCode.Unauthorized));
        Assert.Equal(40 - AdminPanel.MaxAttempts, answers.Count(a => a.StatusCode == HttpStatusCode.TooManyRequests));
    }

    [Fact]
    public async Task Empty_and_giant_passwords_are_refused()
    {
        using var api = await PanelApi.StartAsync();

        foreach (var password in new[] { null, "", new string('a', 100_000) })
            Assert.Equal(HttpStatusCode.Unauthorized, (await LoginAsync(api.Owner(), password)).StatusCode);
    }

    [Fact]
    public async Task The_cookie_is_out_of_reach_for_scripts_and_other_sites()
    {
        using var api = await PanelApi.StartAsync();

        var response = await LoginAsync(api.Owner());
        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie")).ToLowerInvariant();

        Assert.Contains("httponly", cookie);
        Assert.Contains("secure", cookie);
        Assert.Contains("samesite=strict", cookie);
        Assert.Equal("no-store", response.Headers.CacheControl!.ToString());
    }

    // outro site consegue mandar um formulário, mas não o cabeçalho X-Panel (o CORS barra)
    [Fact]
    public async Task Another_site_cannot_act_for_the_admin()
    {
        using var api = await PanelApi.StartAsync();
        var admin = await AdminAsync(api);

        var preflight = new HttpRequestMessage(HttpMethod.Options, "/api/panel/users/1");
        preflight.Headers.Add("Origin", "https://site-malvado.com");
        preflight.Headers.Add("Access-Control-Request-Method", "DELETE");
        preflight.Headers.Add("Access-Control-Request-Headers", "x-panel");
        Assert.False((await admin.SendAsync(preflight)).Headers.Contains("Access-Control-Allow-Origin"));

        admin.DefaultRequestHeaders.Remove(PanelOnlyAttribute.Header);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.DeleteAsync("/api/panel/users/1")).StatusCode);
    }

    [Fact]
    public async Task A_copied_cookie_stops_working_after_logout()
    {
        using var api = await PanelApi.StartAsync();
        var admin = api.Owner();
        var cookie = (await LoginAsync(admin)).Headers.GetValues("Set-Cookie").Single().Split(';')[0].Split('=')[1];

        Assert.Equal(HttpStatusCode.OK, (await api.Owner(panelCookie: cookie).GetAsync("/api/panel/users")).StatusCode);
        await admin.PostAsync("/api/panel/logout", null);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Owner(panelCookie: cookie).GetAsync("/api/panel/users")).StatusCode);
    }

    // o invasor tem TUDO do painel (endereço, senha e até um cookie que vale), mas
    // não está logado com a primeira conta
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Anyone_but_the_first_account_gets_a_404_even_knowing_everything(bool loggedIn)
    {
        using var api = await PanelApi.StartAsync();
        var cookie = (await LoginAsync(api.Owner())).Headers.GetValues("Set-Cookie").Single().Split(';')[0].Split('=')[1];
        var intruder = api.Browser(panelCookie: cookie);
        if (loggedIn) await RegisterAsync(intruder, "ana@kanbular.dev");

        foreach (var (method, url) in Routes(api))
        {
            var response = await CallAsync(intruder, method, url);
            Assert.True(response.StatusCode == HttpStatusCode.NotFound, $"{method} {url}: {response.StatusCode}");
            Assert.Empty(await response.Content.ReadAsByteArrayAsync());
        }
        Assert.Equal(HttpStatusCode.NotFound, (await LoginAsync(intruder)).StatusCode);
    }

    // quem não é o dono também não consegue travar o painel errando a senha
    [Fact]
    public async Task Someone_else_cannot_lock_the_owner_out()
    {
        using var api = await PanelApi.StartAsync();
        for (var i = 0; i < 20; i++) await LoginAsync(api.Browser(), "errada");

        Assert.Equal(HttpStatusCode.NoContent, (await LoginAsync(api.Owner())).StatusCode);
    }

    [Fact]
    public async Task Reports_wait_in_line_until_the_admin_deletes_or_ignores_them()
    {
        using var api = await PanelApi.StartAsync();
        var admin = await AdminAsync(api);
        var bia = api.Browser(key: null);
        var caio = api.Browser(key: null);
        await RegisterAsync(bia, "bia@kanbular.dev");
        await RegisterAsync(caio, "caio@kanbular.dev");
        var published = await bia.PostAsJsonAsync("/api/templates", new SaveTemplateRequest(
            "Golpe", "Resumo", "work", "teal", "solid", true, [new(null, "Hoje", [new("Ler", "", "low")])]));
        var url = $"/api/templates/{(await published.Content.ReadFromJsonAsync<TemplateResponse>())!.Card.Id}";
        var comment = await (await bia.PostAsJsonAsync($"{url}/comments", new TemplateCommentRequest("Clique")))
            .Content.ReadFromJsonAsync<TemplateCommentResponse>();

        Assert.Equal(HttpStatusCode.NoContent, (await caio.PostAsJsonAsync($"{url}/report", new TemplateReportRequest("spam"))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await caio.PostAsJsonAsync(
            $"{url}/comments/{comment!.Id}/report", new TemplateReportRequest("other", "É golpe"))).StatusCode);

        var reports = await ReportsAsync();
        Assert.Equal([null, "Clique"], reports.Select(r => r.Comment));
        Assert.Equal(("É golpe", "bia@kanbular.dev", "Golpe"), (reports[1].Details, reports[1].AuthorEmail, reports[1].TemplateTitle));
        Assert.Equal(2, (await admin.GetFromJsonAsync<PanelSummary>("/api/panel/summary"))!.Reports);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/panel/reports/{reports[0].Id}")).StatusCode);
        Assert.Equal(comment.Id, Assert.Single(await ReportsAsync()).CommentId);
        Assert.Equal(HttpStatusCode.OK, (await caio.GetAsync(url)).StatusCode); // ignorar não exclui nada

        await admin.DeleteAsync($"/api/panel/comments/{comment.Id}");
        Assert.Empty(await ReportsAsync());

        async Task<List<PanelReport>> ReportsAsync() =>
            (await admin.GetFromJsonAsync<PanelPage<PanelReport>>("/api/panel/reports"))!.Items;
    }

    [Fact]
    public async Task Leaving_the_site_closes_the_panel_too()
    {
        using var api = await PanelApi.StartAsync();
        var admin = await AdminAsync(api);

        await admin.PostAsync("/api/auth/logout", null);

        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync("/api/panel/users")).StatusCode);
    }

    [Fact]
    public async Task The_owner_account_cannot_be_changed_from_the_panel()
    {
        using var api = await PanelApi.StartAsync();
        var admin = await AdminAsync(api);

        foreach (var (method, url) in Routes(api).Where(r => r.Url.StartsWith("/api/panel/users/")))
        {
            var response = await CallAsync(admin, method, url.Replace("/1", $"/{AdminPanel.OwnerId}"));
            Assert.True(response.StatusCode == HttpStatusCode.BadRequest, $"{method} {url}: {response.StatusCode}");
        }
        Assert.True(Assert.Single((await UsersAsync(admin)).Items).IsOwner);
    }

    [Fact]
    public async Task The_session_ends_when_idle_and_after_the_maximum_time()
    {
        var clock = new Clock();
        using var api = await PanelApi.StartAsync(clock);

        var idle = await AdminAsync(api);
        clock.Now += AdminPanel.IdleTime + TimeSpan.FromSeconds(1);
        Assert.Equal(HttpStatusCode.Unauthorized, (await idle.GetAsync("/api/panel/users")).StatusCode);

        // sem parar de usar, cai mesmo assim no prazo máximo
        var busy = await AdminAsync(api);
        for (var used = TimeSpan.Zero; used < AdminPanel.MaxTime; used += TimeSpan.FromMinutes(20))
        {
            Assert.Equal(HttpStatusCode.OK, (await busy.GetAsync("/api/panel/users")).StatusCode);
            clock.Now += TimeSpan.FromMinutes(20);
        }
        clock.Now += TimeSpan.FromSeconds(1);
        Assert.Equal(HttpStatusCode.Unauthorized, (await busy.GetAsync("/api/panel/users")).StatusCode);
    }

    [Theory]
    [InlineData("' OR '1'='1")]
    [InlineData("'; DROP TABLE \"Users\"; --")]
    [InlineData("%")]
    [InlineData("_")]
    public async Task The_search_treats_everything_as_plain_text(string search)
    {
        using var api = await PanelApi.StartAsync();
        await RegisterAsync(api.Browser(), "ana@kanbular.dev");
        var admin = await AdminAsync(api);

        foreach (var list in new[] { "users", "projects", "templates", "comments" })
        {
            var json = await admin.GetFromJsonAsync<JsonElement>($"/api/panel/{list}?search={Uri.EscapeDataString(search)}");
            Assert.Equal(0, json.GetProperty("total").GetInt32());
        }
        Assert.Equal(2, (await UsersAsync(admin)).Total);
    }

    [Fact]
    public async Task No_password_or_hash_ever_leaves_in_the_lists()
    {
        using var api = await PanelApi.StartAsync();
        await RegisterAsync(api.Browser(), "ana@kanbular.dev");
        var admin = await AdminAsync(api);

        var json = await admin.GetStringAsync("/api/panel/users") + await admin.GetStringAsync("/api/panel/log");

        Assert.DoesNotContain("passwordHash", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("AQAAAA", json); // como todo hash de senha começa
    }

    // ---------- usando ----------

    private static async Task<PanelPage<PanelUser>> UsersAsync(HttpClient admin, string search = "") =>
        (await admin.GetFromJsonAsync<PanelPage<PanelUser>>($"/api/panel/users?search={Uri.EscapeDataString(search)}"))!;

    [Fact]
    public async Task Changing_a_password_logs_the_person_out_and_only_the_new_one_works()
    {
        using var api = await PanelApi.StartAsync();
        var ana = api.Browser(key: null);
        var user = await RegisterAsync(ana, "ana@kanbular.dev");
        var admin = await AdminAsync(api);

        var response = await admin.PostAsync($"/api/panel/users/{user.Id}/password", null);
        var created = await response.Content.ReadFromJsonAsync<PanelNewPassword>();

        Assert.Equal(HttpStatusCode.Unauthorized, (await ana.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SiteLoginAsync(ana, "ana@kanbular.dev", "senha123!")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SiteLoginAsync(ana, "ana@kanbular.dev", created!.Password)).StatusCode);
    }

    [Theory]
    [InlineData("curta1!", false)]
    [InlineData("1111111111", false)]
    [InlineData("dez-letras", true)]
    public void A_weak_panel_password_is_refused(string password, bool accepted) =>
        Assert.Equal(accepted, AdminPanel.ValidatePassword(password) is null);

    [Fact]
    public void Generated_passwords_follow_the_site_rules()
    {
        for (var i = 0; i < 200; i++) Assert.Null(Kanbular.Api.Rules.AuthRules.ValidatePassword(Secrets.NewUserPassword()));
        Assert.True(AdminPanel.IsValidPath(Secrets.NewPath()));
    }

    [Fact]
    public async Task A_blocked_person_leaves_right_away_and_comes_back_when_unblocked()
    {
        using var api = await PanelApi.StartAsync();
        var ana = api.Browser(key: null);
        var user = await RegisterAsync(ana, "ana@kanbular.dev");
        var admin = await AdminAsync(api);

        await admin.PutAsJsonAsync($"/api/panel/users/{user.Id}/blocked", new PanelBlockRequest(true));

        Assert.Equal(HttpStatusCode.Unauthorized, (await ana.GetAsync("/api/projects")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SiteLoginAsync(ana, "ana@kanbular.dev", "senha123!")).StatusCode);
        // quem erra a senha não fica sabendo do bloqueio
        Assert.Equal(HttpStatusCode.Unauthorized, (await SiteLoginAsync(ana, "ana@kanbular.dev", "chute1!")).StatusCode);

        await admin.PutAsJsonAsync($"/api/panel/users/{user.Id}/blocked", new PanelBlockRequest(false));
        Assert.Equal(HttpStatusCode.OK, (await SiteLoginAsync(ana, "ana@kanbular.dev", "senha123!")).StatusCode);
    }

    [Fact]
    public async Task A_photo_can_be_seen_and_removed()
    {
        using var api = await PanelApi.StartAsync();
        var ana = api.Browser(key: null);
        var user = await RegisterAsync(ana, "ana@kanbular.dev");
        var admin = await AdminAsync(api);
        var png = Convert.ToBase64String([0x89, 0x50, 0x4E, 0x47, 1, 2, 3, 4]);
        await ana.PutAsJsonAsync("/api/auth/me", new UpdateProfileRequest("Ana", Photo: $"data:image/png;base64,{png}"));

        var photo = Assert.Single((await UsersAsync(admin, "ana@")).Items).Avatar.Photo!;
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync(photo)).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/panel/users/{user.Id}/photo")).StatusCode);

        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync(photo)).StatusCode);
        Assert.Null((await ana.GetFromJsonAsync<UserResponse>("/api/auth/me"))!.Photo);
        Assert.Null(Assert.Single((await UsersAsync(admin, "ana@")).Items).Avatar.Photo);
        Assert.Contains($"Removeu a foto da conta #{user.Id}", await admin.GetStringAsync("/api/panel/log"));
        Assert.Equal(HttpStatusCode.NotFound, (await admin.DeleteAsync($"/api/panel/users/{user.Id}/photo")).StatusCode);
    }

    [Fact]
    public async Task Templates_and_comments_can_be_found_and_deleted()
    {
        using var api = await PanelApi.StartAsync();
        var ana = api.Browser(key: null);
        await RegisterAsync(ana, "ana@kanbular.dev");
        var admin = await AdminAsync(api);

        var published = await (await ana.PostAsJsonAsync("/api/templates", new SaveTemplateRequest(
            "Saúde em dia", "Hábitos", "health", "teal", "solid", true, [new(null, "Hoje", [])])))
            .Content.ReadFromJsonAsync<TemplateResponse>();
        var url = $"/api/templates/{published!.Card.Id}";
        await ana.PostAsJsonAsync($"{url}/comments", new TemplateCommentRequest("Compre no meu site"));

        var templates = await admin.GetFromJsonAsync<PanelPage<PanelTemplate>>("/api/panel/templates?search=saude");
        var comments = await admin.GetFromJsonAsync<PanelPage<PanelComment>>("/api/panel/comments?search=compre");
        Assert.Equal(("ana@kanbular.dev", 1), (templates!.Items.Single().OwnerEmail, templates.Items[0].Comments));
        Assert.Equal("Saúde em dia", comments!.Items.Single().TemplateTitle);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/panel/comments/{comments.Items[0].Id}")).StatusCode);
        Assert.Equal("[]", await ana.GetStringAsync($"{url}/comments"));
        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/panel/templates/{templates.Items[0].Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await ana.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.DeleteAsync(url.Replace("/api/", "/api/panel/"))).StatusCode);

        var log = await admin.GetStringAsync("/api/panel/log");
        Assert.Contains("Excluiu o template #", log);
        Assert.Contains("coment", log);
    }

    // eles vêm do código: excluídos aqui, voltariam sozinhos
    [Fact]
    public async Task Official_templates_stay_out_of_the_panel()
    {
        using var api = await PanelApi.StartAsync();
        var admin = await AdminAsync(api);
        using var scope = api.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<TemplateService>().SyncOfficialsAsync(OfficialTemplates.All);
        var id = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Templates.Select(t => t.Id).FirstAsync();

        Assert.Empty((await admin.GetFromJsonAsync<PanelPage<PanelTemplate>>("/api/panel/templates"))!.Items);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.DeleteAsync($"/api/panel/templates/{id}")).StatusCode);
    }

    // o login que já estava no meio do caminho quando o bloqueio veio
    [Fact]
    public async Task A_session_created_during_the_block_does_not_work()
    {
        using var api = await PanelApi.StartAsync();
        var ana = api.Browser(key: null);
        var user = await RegisterAsync(ana, "ana@kanbular.dev");

        using (var scope = api.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            (await db.Users.FindAsync(user.Id))!.BlockedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
        }

        Assert.Equal(HttpStatusCode.Unauthorized, (await ana.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Editing_checks_the_same_rules_as_the_site()
    {
        using var api = await PanelApi.StartAsync();
        var ana = await RegisterAsync(api.Browser(), "ana@kanbular.dev");
        await RegisterAsync(api.Browser(), "bia@kanbular.dev");
        var admin = await AdminAsync(api);

        Task<HttpResponseMessage> EditAsync(string name, string email) =>
            admin.PutAsJsonAsync($"/api/panel/users/{ana.Id}", new PanelUpdateUserRequest(name, email));

        Assert.Equal(HttpStatusCode.Conflict, (await EditAsync("Ana", "BIA@kanbular.dev")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await EditAsync("Ana", "sem-arroba")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await EditAsync(" ", "ana@kanbular.dev")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await EditAsync("Ana Lima", " Nova@Kanbular.dev ")).StatusCode);

        var user = Assert.Single((await UsersAsync(admin, "ana lima")).Items);
        Assert.Equal("nova@kanbular.dev", user.Email);
    }

    [Fact]
    public async Task Deleting_removes_the_account_and_its_projects_and_everything_is_logged()
    {
        using var api = await PanelApi.StartAsync();
        var ana = api.Browser(key: null);
        var user = await RegisterAsync(ana, "ana@kanbular.dev");
        await ana.GetAsync("/api/projects"); // cria o principal
        var extra = await (await ana.PostAsJsonAsync("/api/projects", new CreateProjectRequest("Extra", "purple", "solid")))
            .Content.ReadFromJsonAsync<ProjectResponse>(JsonSerializerOptions.Web);
        var admin = await AdminAsync(api);

        var projects = await admin.GetFromJsonAsync<PanelPage<PanelProject>>("/api/panel/projects?search=ana@");
        Assert.Equal(2, projects!.Total);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/panel/projects/{extra!.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest,
            (await admin.DeleteAsync($"/api/panel/projects/{projects.Items.Single(p => p.IsMain).Id}")).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/panel/users/{user.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.DeleteAsync($"/api/panel/users/{user.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await ana.GetAsync("/api/auth/me")).StatusCode);

        var summary = await admin.GetFromJsonAsync<PanelSummary>("/api/panel/summary");
        Assert.Equal((1, 0), (summary!.Users, summary.Projects));

        var log = await admin.GetFromJsonAsync<List<PanelLogEntry>>("/api/panel/log");
        Assert.Equal(
            [$"Excluiu a conta #{user.Id}", $"Excluiu o projeto #{extra.Id} (da conta #{user.Id})", "Entrou no painel"],
            log!.Select(l => l.Action));
    }
}
