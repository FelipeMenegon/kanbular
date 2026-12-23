using System.Net;
using System.Net.Http.Json;
using Kanbular.Api.Dtos;
using Kanbular.Api.Tests.Helpers;

namespace Kanbular.Api.Tests.Api;

// O Marketplace por HTTP: login, dados que não podem vazar e limite de pedidos
public class TemplatesApiTests
{
    private static readonly SaveTemplateRequest Template = new(
        "Mudar de vida", "Hábitos", "personal", "teal", "solid", false, [new(null, "Hoje", [new("Ler", "", "low")])]);

    private static async Task<HttpClient> LoginAsync(KanbularApiFactory factory, string name, string email)
    {
        var browser = factory.CreateBrowser();
        var response = await browser.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest(name, email, "senha123!", CaptchaToken: "token"));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return browser;
    }

    [Fact]
    public async Task The_marketplace_requires_login()
    {
        using var factory = new KanbularApiFactory();
        var response = await factory.CreateBrowser().GetAsync("/api/templates");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task From_publishing_to_using_without_leaking_who_is_behind()
    {
        using var factory = new KanbularApiFactory();
        var ana = await LoginAsync(factory, "Ana Sobrenome", "ana@kanbular.dev");
        var bia = await LoginAsync(factory, "Bia Segredo", "bia@kanbular.dev");

        var published = await (await ana.PostAsJsonAsync("/api/templates", Template)).Content.ReadFromJsonAsync<TemplateResponse>();
        var url = $"/api/templates/{published!.Card.Id}";
        Assert.Equal(HttpStatusCode.NoContent, (await bia.PutAsync($"{url}/like", null)).StatusCode);
        (await bia.PostAsJsonAsync($"{url}/comments", new TemplateCommentRequest("Adorei"))).EnsureSuccessStatusCode();

        var json = await bia.GetStringAsync("/api/templates?search=vida&sort=likes")
            + await bia.GetStringAsync(url) + await ana.GetStringAsync($"{url}/comments");
        Assert.Contains("Adorei", json);
        foreach (var secret in new[] { "Sobrenome", "Segredo", "@kanbular.dev", "ownerId", "authorId", "userId" })
            Assert.DoesNotContain(secret, json, StringComparison.OrdinalIgnoreCase);

        var project = await (await bia.PostAsync($"{url}/use", null)).Content.ReadFromJsonAsync<ProjectResponse>();
        var create = await bia.PostAsJsonAsync("/api/tasks", new CreateTaskRequest(project!.Id, "Nova", "", "low"));
        Assert.Equal(HttpStatusCode.Forbidden, create.StatusCode);

        Assert.Equal(HttpStatusCode.NotFound, (await bia.PutAsJsonAsync(url, Template)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bia.DeleteAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await ana.DeleteAsync(url)).StatusCode);
    }

    [Fact]
    public async Task A_malformed_template_is_a_400_and_not_a_crash()
    {
        using var factory = new KanbularApiFactory();
        var ana = await LoginAsync(factory, "Ana", "ana@kanbular.dev");

        foreach (var body in new object[]
        {
            new { },
            new { title = "a", summary = "b", category = "work", color = "teal", style = "solid", columns = new object?[] { null } },
            new { title = "a", summary = "b", category = "work", color = "teal", style = "solid",
                columns = new[] { new { name = "c", tasks = new[] { new { title = (string?)null } } } } },
        })
            Assert.Equal(HttpStatusCode.BadRequest, (await ana.PostAsJsonAsync("/api/templates", body)).StatusCode);
    }

    [Fact]
    public async Task Too_many_comments_in_a_minute_are_refused()
    {
        using var factory = new KanbularApiFactory();
        var ana = await LoginAsync(factory, "Ana", "ana@kanbular.dev");
        var published = await (await ana.PostAsJsonAsync("/api/templates", Template)).Content.ReadFromJsonAsync<TemplateResponse>();
        var url = $"/api/templates/{published!.Card.Id}/comments";

        HttpStatusCode last = default;
        for (var i = 0; i < 20; i++)
            last = (await ana.PostAsJsonAsync(url, new TemplateCommentRequest("Spam"))).StatusCode;

        Assert.Equal(HttpStatusCode.TooManyRequests, last);
    }
}
