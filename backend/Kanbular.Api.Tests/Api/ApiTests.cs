using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Kanbular.Api.Dtos;
using Kanbular.Api.Tests.Helpers;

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
            new RegisterRequest("Ana", email, "senha1!", CaptchaToken: "token"));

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
            new LoginRequest("ana@kanbular.dev", "senha1!", CaptchaToken: "token"));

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
}
