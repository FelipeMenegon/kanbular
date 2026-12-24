using System.Net;
using System.Net.Http.Json;
using Kanbular.Api.Dtos;
using Kanbular.Api.Tests.Helpers;

namespace Kanbular.Api.Tests.Api;

// O código de 6 números que confirma o e-mail, por HTTP
public class EmailConfirmationApiTests
{
    private const string Email = "ana@kanbular.dev";

    private static readonly SaveTemplateRequest Template = new(
        "Mudar de vida", "Hábitos", "personal", "teal", "solid", false, [new(null, "Hoje", [new("Ler", "", "low")])]);

    private static async Task<(HttpClient Browser, UserResponse User)> RegisterAsync(KanbularApiFactory factory)
    {
        var browser = factory.CreateBrowser();
        var response = await browser.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Ana", Email, "senha123!", CaptchaToken: "token"));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (browser, (await response.Content.ReadFromJsonAsync<UserResponse>())!);
    }

    private static Task<HttpResponseMessage> AskAsync(HttpClient browser) =>
        browser.PostAsync("/api/auth/me/email/code", null);

    private static Task<HttpResponseMessage> ConfirmAsync(HttpClient browser, string code) =>
        browser.PostAsJsonAsync("/api/auth/me/email/confirm", new ConfirmEmailRequest(code));

    private static async Task<bool> PendingAsync(HttpClient browser) =>
        (await browser.GetFromJsonAsync<UserResponse>("/api/auth/me"))!.ConfirmEmail;

    [Fact]
    public async Task From_the_new_account_to_the_confirmed_email()
    {
        var resend = new FakeResend();
        using var factory = new KanbularApiFactory { Resend = resend };
        var (ana, user) = await RegisterAsync(factory);
        Assert.True(user.ConfirmEmail);
        Assert.Empty(resend.Emails); // quem pede é a tela

        var asked = await (await AskAsync(ana)).Content.ReadFromJsonAsync<EmailCodeResponse>();
        Assert.InRange(asked!.WaitSeconds, 50, 60);
        await AskAsync(ana); // abriu a tela de novo: não manda outro
        var email = Assert.Single(resend.Emails);
        Assert.Equal(Email, email.GetProperty("to")[0].GetString());
        Assert.Contains(resend.LastCode, email.GetProperty("html").GetString());
        Assert.DoesNotContain("Ana", email.GetProperty("html").GetString()); // o nome seria um recado de graça

        var wrong = await ConfirmAsync(ana, resend.LastCode == "000000" ? "000001" : "000000");
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
        Assert.True(await PendingAsync(ana));

        var right = await ConfirmAsync(ana, resend.LastCode);
        Assert.False((await right.Content.ReadFromJsonAsync<UserResponse>())!.ConfirmEmail);
        Assert.False(await PendingAsync(ana));
    }

    [Fact]
    public async Task Until_then_the_person_only_misses_what_reaches_other_people()
    {
        var resend = new FakeResend();
        using var factory = new KanbularApiFactory { Resend = resend };
        var (ana, _) = await RegisterAsync(factory);

        (await ana.PostAsJsonAsync("/api/projects", new { name = "Meu projeto", color = "teal", style = "solid" })).EnsureSuccessStatusCode();
        (await ana.GetAsync("/api/templates")).EnsureSuccessStatusCode();

        foreach (var refused in new[]
        {
            await ana.PostAsJsonAsync("/api/templates", Template),
            await ana.PutAsJsonAsync("/api/templates/1", Template),
            await ana.PostAsJsonAsync("/api/templates/1/comments", new TemplateCommentRequest("Oi")),
            await ana.PostAsJsonAsync("/api/collaborators/requests", new SendCollabRequest("ABCD2345")),
            await ana.PostAsJsonAsync("/api/projects/1/invites", new SendProjectInviteRequest(2)),
        })
        {
            Assert.Equal(HttpStatusCode.Forbidden, refused.StatusCode);
            Assert.Contains("Confirme o seu e-mail", await refused.Content.ReadAsStringAsync());
        }

        await AskAsync(ana);
        (await ConfirmAsync(ana, resend.LastCode)).EnsureSuccessStatusCode();
        (await ana.PostAsJsonAsync("/api/templates", Template)).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task A_new_email_has_to_be_confirmed_again_and_the_old_code_is_useless()
    {
        var resend = new FakeResend();
        using var factory = new KanbularApiFactory { Resend = resend };
        var (ana, _) = await RegisterAsync(factory);
        await AskAsync(ana);
        var old = resend.LastCode;

        (await ana.PutAsJsonAsync("/api/auth/me/email", new ChangeEmailRequest("nova@kanbular.dev", "senha123!"))).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await ConfirmAsync(ana, old)).StatusCode);

        await AskAsync(ana);
        Assert.Equal("nova@kanbular.dev", resend.Emails[^1].GetProperty("to")[0].GetString());
        (await ConfirmAsync(ana, resend.LastCode)).EnsureSuccessStatusCode();
        Assert.False(await PendingAsync(ana));
    }

    [Fact]
    public async Task When_the_email_does_not_go_out_the_person_knows_and_can_try_again()
    {
        var resend = new FakeResend { Down = true };
        using var factory = new KanbularApiFactory { Resend = resend };
        var (ana, _) = await RegisterAsync(factory);
        Assert.Equal(HttpStatusCode.BadRequest, (await AskAsync(ana)).StatusCode);

        resend.Down = false;
        Assert.Equal(HttpStatusCode.OK, (await AskAsync(ana)).StatusCode);
        Assert.Single(resend.Emails);
    }

    [Theory]
    [InlineData("en", "is your Kanbular code")]
    [InlineData("es", "es tu código de Kanbular")]
    public async Task The_email_comes_in_the_language_of_the_person(string language, string subject)
    {
        var resend = new FakeResend();
        using var factory = new KanbularApiFactory { Resend = resend };
        var (ana, _) = await RegisterAsync(factory);
        ana.DefaultRequestHeaders.Add("Accept-Language", language);

        await AskAsync(ana);
        Assert.Contains(subject, Assert.Single(resend.Emails).GetProperty("subject").GetString());
    }

    [Fact]
    public async Task Without_the_key_nobody_has_to_confirm()
    {
        using var factory = new KanbularApiFactory();
        var (ana, user) = await RegisterAsync(factory);

        Assert.False(user.ConfirmEmail);
        (await ana.PostAsJsonAsync("/api/templates", Template)).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task The_routes_require_login()
    {
        using var factory = new KanbularApiFactory();
        var visitor = factory.CreateBrowser();

        Assert.Equal(HttpStatusCode.Unauthorized, (await AskAsync(visitor)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await ConfirmAsync(visitor, "123456")).StatusCode);
    }
}
