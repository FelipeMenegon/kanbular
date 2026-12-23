using System.Net;
using System.Net.Http.Json;
using Kanbular.Api.Dtos;
using Kanbular.Api.Tests.Helpers;

namespace Kanbular.Api.Tests.Api;

// O caminho inteiro por HTTP, como o Angular faz: Bia gera o código, Ana
// abre o convite, manda a solicitação e Bia aceita.
public class CollaboratorsApiTests
{
    private static async Task<HttpClient> LoggedInAsync(KanbularApiFactory factory, string name, string email)
    {
        var browser = factory.CreateBrowser();
        var response = await browser.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest(name, email, "senha123!", CaptchaToken: "token"));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return browser;
    }

    [Fact]
    public async Task Collaborator_routes_require_login()
    {
        using var factory = new KanbularApiFactory();

        var response = await factory.CreateBrowser().GetAsync("/api/collaborators/code");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task From_code_to_collaborators()
    {
        using var factory = new KanbularApiFactory();
        var ana = await LoggedInAsync(factory, "Ana Souza", "ana@kanbular.dev");
        var bia = await LoggedInAsync(factory, "Bia Lima", "bia@kanbular.dev");

        var biaCode = (await bia.GetFromJsonAsync<CollabCodeResponse>("/api/collaborators/code"))!.Code;

        var invite = await ana.GetFromJsonAsync<CollabInviteResponse>($"/api/collaborators/invite/{biaCode}");
        Assert.Equal("Bia", invite!.Name);

        var sent = await ana.PostAsJsonAsync("/api/collaborators/requests", new SendCollabRequest(biaCode));
        Assert.Equal(HttpStatusCode.OK, sent.StatusCode);

        var forBia = await bia.GetFromJsonAsync<CollabOverviewResponse>("/api/collaborators");
        var request = Assert.Single(forBia!.Received);
        Assert.Equal("Ana", request.Name);

        var accepted = await bia.PostAsync($"/api/collaborators/requests/{request.RequestId}/accept", null);
        Assert.Equal(HttpStatusCode.NoContent, accepted.StatusCode);

        var forAna = await ana.GetFromJsonAsync<CollabOverviewResponse>("/api/collaborators");
        Assert.Equal("Bia", Assert.Single(forAna!.Collaborators).Name);
    }

    [Fact]
    public async Task An_unknown_code_is_not_found()
    {
        using var factory = new KanbularApiFactory();
        var ana = await LoggedInAsync(factory, "Ana", "ana@kanbular.dev");

        var response = await ana.GetAsync("/api/collaborators/invite/ABCD2345");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
