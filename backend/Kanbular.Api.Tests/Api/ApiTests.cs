using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kanbular.Api.Tests.Api;

// Testes de integração: a API inteira roda (rotas, login com cookie,
// [Authorize], tratamento de erros) e o teste conversa com ela por HTTP,
// do jeito que o Angular conversa.
//
// Cada teste sobe a sua própria API (new KanbularApiFactory()): assim o
// limite de 5 tentativas de login por minuto de um teste não atrapalha o outro.
public class ApiTests
{
    // o corpo de erro que a API manda (ProblemDetails)
    private record Problem(int Status, string? Detail, string? Error);

    private static async Task<HttpResponseMessage> RegisterAsync(HttpClient browser, string email)
    {
        var response = await browser.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Ana", email, "senha123!", CaptchaToken: "token"));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return response;
    }

    [Fact]
    public async Task Data_routes_require_login()
    {
        using var factory = new KanbularApiFactory();
        var browser = factory.CreateBrowser();

        var response = await browser.GetAsync("/api/projects");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("/api/auth/google", HttpStatusCode.Redirect)]
    [InlineData("/api/templates/999", HttpStatusCode.NotFound)] // passa pelo tratador de erros
    public async Task Every_response_has_the_security_headers(string url, HttpStatusCode expected)
    {
        using var factory = new KanbularApiFactory();
        var browser = factory.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        await RegisterAsync(browser, "ana@kanbular.dev");

        var response = await browser.GetAsync(url);

        Assert.Equal(expected, response.StatusCode);
        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Contains("default-src 'none'", response.Headers.GetValues("Content-Security-Policy").Single());
    }

    [Fact]
    public async Task After_registering_the_user_is_logged_in_and_has_the_main_project()
    {
        using var factory = new KanbularApiFactory();
        var browser = factory.CreateBrowser();
        await RegisterAsync(browser, "ana@kanbular.dev");

        // o cookie do cadastro vai sozinho nesta chamada
        var projects = await browser.GetFromJsonAsync<List<ProjectResponse>>("/api/projects");

        var main = Assert.Single(projects!);
        Assert.Equal("Principal", main.Name);
        Assert.Equal(4, main.Columns.Count);
    }

    [Fact]
    public async Task The_owner_id_never_leaves_the_api()
    {
        using var factory = new KanbularApiFactory();
        var browser = factory.CreateBrowser();
        await RegisterAsync(browser, "ana@kanbular.dev");

        var json = await browser.GetStringAsync("/api/projects");

        Assert.DoesNotContain("ownerId", json, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task A_refused_request_comes_back_as_problem_details()
    {
        using var factory = new KanbularApiFactory();
        var browser = factory.CreateBrowser();
        await RegisterAsync(browser, "ana@kanbular.dev");

        var response = await browser.PostAsJsonAsync("/api/projects",
            new CreateProjectRequest("Projeto", "arco-iris", "solid"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.Content.ReadFromJsonAsync<Problem>(JsonSerializerOptions.Web);
        Assert.Equal("Cor inválida.", problem!.Detail);
    }

    [Fact]
    public async Task A_failed_captcha_is_marked_so_the_front_can_tell()
    {
        using var factory = new KanbularApiFactory { CaptchaPasses = false };
        var browser = factory.CreateBrowser();

        var response = await browser.PostAsJsonAsync("/api/auth/login",
            new LoginRequest("ana@kanbular.dev", "senha123!", CaptchaToken: "token"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<Problem>(JsonSerializerOptions.Web);
        Assert.Equal("captcha", problem!.Error);
    }

    [Fact]
    public async Task A_wrong_password_is_unauthorized()
    {
        using var factory = new KanbularApiFactory();
        await RegisterAsync(factory.CreateBrowser(), "ana@kanbular.dev");

        var response = await factory.CreateBrowser().PostAsJsonAsync("/api/auth/login",
            new LoginRequest("ana@kanbular.dev", "senhaErrada1!", CaptchaToken: "token"));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<Problem>(JsonSerializerOptions.Web);
        Assert.Equal("E-mail ou senha incorretos", problem!.Detail);
    }

    [Fact]
    public async Task One_user_cannot_touch_another_users_project()
    {
        using var factory = new KanbularApiFactory();

        // dois "navegadores" = duas pessoas, cada uma com o seu cookie
        var ana = factory.CreateBrowser();
        var bia = factory.CreateBrowser();
        await RegisterAsync(ana, "ana@kanbular.dev");
        await RegisterAsync(bia, "bia@kanbular.dev");

        var created = await ana.PostAsJsonAsync("/api/projects", new CreateProjectRequest("Da Ana", "blue", "solid"));
        var project = await created.Content.ReadFromJsonAsync<ProjectResponse>();

        var response = await bia.DeleteAsync($"/api/projects/{project!.Id}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    // ---------- sessões conectadas ----------

    // a mesma conta logada em dois navegadores (ex.: notebook e celular)
    private static async Task<(HttpClient Notebook, HttpClient Phone)> TwoSessionsAsync(KanbularApiFactory factory)
    {
        var notebook = factory.CreateBrowser();
        await RegisterAsync(notebook, "ana@kanbular.dev");

        var phone = factory.CreateBrowser();
        var login = await phone.PostAsJsonAsync("/api/auth/login",
            new LoginRequest("ana@kanbular.dev", "senha123!", CaptchaToken: "token"));
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);

        return (notebook, phone);
    }

    [Fact]
    public async Task Each_login_shows_up_as_a_session()
    {
        using var factory = new KanbularApiFactory();
        var (notebook, _) = await TwoSessionsAsync(factory);

        var sessions = await notebook.GetFromJsonAsync<List<SessionResponse>>("/api/auth/me/sessions");

        Assert.Equal(2, sessions!.Count);
        Assert.True(sessions[0].Current); // a deste navegador vem primeiro
        Assert.False(sessions[1].Current);
    }

    [Fact]
    public async Task Ending_another_session_logs_that_browser_out()
    {
        using var factory = new KanbularApiFactory();
        var (notebook, phone) = await TwoSessionsAsync(factory);

        var sessions = await notebook.GetFromJsonAsync<List<SessionResponse>>("/api/auth/me/sessions");
        var phoneSession = sessions!.Single(s => !s.Current);
        var end = await notebook.DeleteAsync($"/api/auth/me/sessions/{phoneSession.Id}");

        Assert.Equal(HttpStatusCode.NoContent, end.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await phone.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await notebook.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Changing_the_password_logs_the_other_sessions_out()
    {
        using var factory = new KanbularApiFactory();
        var (notebook, phone) = await TwoSessionsAsync(factory);

        var change = await notebook.PutAsJsonAsync("/api/auth/me/password",
            new ChangePasswordRequest("senha123!", "nova123!"));

        Assert.Equal(HttpStatusCode.OK, change.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await phone.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await notebook.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task A_wrong_current_password_is_400_so_the_front_does_not_log_out()
    {
        using var factory = new KanbularApiFactory();
        var browser = factory.CreateBrowser();
        await RegisterAsync(browser, "ana@kanbular.dev");

        var response = await browser.PutAsJsonAsync("/api/auth/me/password",
            new ChangePasswordRequest("errada1!", "nova123!"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<Problem>(JsonSerializerOptions.Web);
        Assert.Equal("password", problem!.Error);
    }

    [Fact]
    public async Task An_expired_session_does_not_work_and_is_erased()
    {
        using var factory = new KanbularApiFactory();
        var browser = factory.CreateBrowser();
        await RegisterAsync(browser, "ana@kanbular.dev");
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var expired = DateTime.UtcNow - SessionService.Lifetime - TimeSpan.FromMinutes(1);
        await db.Sessions.ExecuteUpdateAsync(s => s.SetProperty(x => x.LastSeenAt, expired));

        Assert.Equal(HttpStatusCode.Unauthorized, (await browser.GetAsync("/api/projects")).StatusCode);

        await new ActivityCleanup(factory.Services.GetRequiredService<IServiceScopeFactory>(), NullLogger<ActivityCleanup>.Instance)
            .CleanAsync(CancellationToken.None);
        Assert.Empty(await db.Sessions.ToListAsync());
    }

    [Fact]
    public async Task The_details_of_a_task_travel_through_the_api()
    {
        using var factory = new KanbularApiFactory();
        var browser = factory.CreateBrowser();
        await RegisterAsync(browser, "ana@kanbular.dev");
        var project = (await browser.GetFromJsonAsync<List<ProjectResponse>>("/api/projects"))!.Single();
        var created = await browser.PostAsJsonAsync("/api/tasks",
            new { projectId = project.Id, title = "Pagar", description = "", priority = "low" });
        var id = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("tasks")[0].GetProperty("id").GetInt32();

        var updated = await browser.PutAsJsonAsync($"/api/tasks/{id}", new { labels = new[] { "Casa" }, checklist = new[] { new { text = "Boleto", done = true } } });
        var task = (await updated.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("tasks")[0];
        Assert.Equal("Casa", task.GetProperty("labels")[0].GetString());
        Assert.True(task.GetProperty("checklist")[0].GetProperty("done").GetBoolean());

        var comments = await browser.PostAsJsonAsync($"/api/tasks/{id}/comments", new { text = "Pago\0!" });
        Assert.Equal("Pago!", (await comments.Content.ReadFromJsonAsync<JsonElement>())[0].GetProperty("text").GetString());
        var found = await browser.GetFromJsonAsync<JsonElement>("/api/tasks/search?q=PAGAR");
        Assert.Equal(1, found.GetProperty("total").GetInt32());

        Assert.Equal(HttpStatusCode.OK, (await browser.DeleteAsync($"/api/tasks/{id}")).StatusCode);
    }

    [Fact]
    public async Task An_attachment_is_not_downloaded_twice()
    {
        using var factory = new KanbularApiFactory();
        var browser = factory.CreateBrowser();
        await RegisterAsync(browser, "ana@kanbular.dev");
        using var form = new MultipartFormDataContent { { new ByteArrayContent([0x89, 0x50, 0x4E, 0x47, 1]), "file", "foto.png" } };
        var uploaded = await (await browser.PostAsync("/api/attachments/inline", form)).Content.ReadFromJsonAsync<AttachmentResponse>();

        var first = await browser.GetAsync($"/api/attachments/{uploaded!.Id}");
        var request = new HttpRequestMessage(HttpMethod.Get, $"/api/attachments/{uploaded.Id}");
        request.Headers.IfNoneMatch.Add(first.Headers.ETag!);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.NotModified, (await browser.SendAsync(request)).StatusCode);
    }

    [Fact]
    public async Task After_logout_a_copied_cookie_no_longer_works()
    {
        using var factory = new KanbularApiFactory();
        var browser = factory.CreateBrowser();
        var register = await RegisterAsync(browser, "ana@kanbular.dev");

        // alguém copiou o cookie antes da pessoa sair
        var cookie = register.Headers.GetValues("Set-Cookie").First(c => c.StartsWith("kanbular_session="));
        await browser.PostAsync("/api/auth/logout", null);

        var thief = factory.CreateBrowser();
        thief.DefaultRequestHeaders.Add("Cookie", cookie.Split(';')[0]);

        Assert.Equal(HttpStatusCode.Unauthorized, (await thief.GetAsync("/api/auth/me")).StatusCode);
    }
}
