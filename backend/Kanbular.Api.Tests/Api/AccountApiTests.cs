using System.IO.Compression;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Rules;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Kanbular.Api.Tests.Api;

// A conta por HTTP: aceite dos Termos, cópia dos dados e textos estranhos na URL
public class AccountApiTests
{
    private static async Task<HttpClient> RegisterAsync(KanbularApiFactory factory, string name)
    {
        var browser = factory.CreateBrowser();
        (await browser.PostAsJsonAsync("/api/auth/register", new RegisterRequest(
            name, $"{name.ToLowerInvariant()}@kanbular.dev", "senha123!", CaptchaToken: "token"))).EnsureSuccessStatusCode();
        return browser;
    }

    [Fact]
    public async Task Whoever_accepted_an_old_version_is_asked_to_accept_the_new_one()
    {
        using var factory = new KanbularApiFactory();
        var ana = await RegisterAsync(factory, "Ana");
        async Task<string?> PendingAsync() => (await ana.GetFromJsonAsync<UserResponse>("/api/auth/me"))!.NewTerms;
        Assert.Null(await PendingAsync()); // o cadastro já aceita a versão de hoje

        using (var scope = factory.Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<AppDbContext>().Users
                .ExecuteUpdateAsync(s => s.SetProperty(u => u.TermsVersion, "2020-01-01"));
        Assert.Equal(LegalRules.TermsVersion, await PendingAsync());

        var old = await ana.PutAsJsonAsync("/api/auth/me/terms", new AcceptTermsRequest("2020-01-01"));
        Assert.Equal(HttpStatusCode.Conflict, old.StatusCode);
        var current = await ana.PutAsJsonAsync("/api/auth/me/terms", new AcceptTermsRequest(LegalRules.TermsVersion));
        Assert.Null((await current.Content.ReadFromJsonAsync<UserResponse>())!.NewTerms);
        Assert.Null(await PendingAsync());
    }

    [Fact]
    public async Task The_copy_of_the_data_has_everything_of_mine_and_nothing_private_of_others()
    {
        using var factory = new KanbularApiFactory();
        var ana = await RegisterAsync(factory, "Ana");
        var bia = await RegisterAsync(factory, "Bia");
        await CreateTaskAsync(ana, "Pagar a conta");
        await CreateTaskAsync(bia, "Segredo da Bia");
        using var form = new MultipartFormDataContent { { new ByteArrayContent([0x89, 0x50, 0x4E, 0x47, 1]), "file", "foto.png" } };
        (await ana.PostAsync("/api/attachments/inline", form)).EnsureSuccessStatusCode();

        var response = await ana.GetAsync("/api/auth/me/export");
        Assert.Equal("application/zip", response.Content.Headers.ContentType!.MediaType);
        Assert.StartsWith("kanbular-meus-dados-", response.Content.Headers.ContentDisposition!.FileNameStar);
        using var zip = new ZipArchive(await response.Content.ReadAsStreamAsync());
        var files = zip.Entries.ToDictionary(e => e.FullName, e => new StreamReader(e.Open()).ReadToEnd());

        Assert.Contains("LEIA-ME.txt", files.Keys);
        Assert.Contains(files.Keys, name => name.StartsWith("arquivos/") && name.EndsWith("foto.png"));
        var account = JsonDocument.Parse(files["conta.json"]).RootElement;
        Assert.Equal("ana@kanbular.dev", account.GetProperty("email").GetString());
        Assert.Contains("Pagar a conta", Assert.Single(files, f => f.Key.StartsWith("projetos/")).Value);

        var everything = string.Concat(files.Values);
        foreach (var secret in new[] { "bia@", "Segredo da Bia", "senha123!", "PasswordHash" })
            Assert.DoesNotContain(secret, everything);
    }

    [Theory]
    [InlineData("en", "kanbular-my-data-", "README.txt", "account.json", "projects/", "Main", "To Do")]
    [InlineData("es", "kanbular-mis-datos-", "LÉEME.txt", "cuenta.json", "proyectos/", "Principal", "Por hacer")]
    public async Task The_copy_comes_in_the_language_of_the_person(
        string language, string fileName, string readme, string account, string projects, string main, string column)
    {
        using var factory = new KanbularApiFactory();
        var ana = await RegisterAsync(factory, "Ana");
        await CreateTaskAsync(ana, "Pagar a conta");

        // o link do site não consegue mandar o cabeçalho: o idioma vai no endereço
        var response = await ana.GetAsync($"/api/auth/me/export?lang={language}");
        Assert.StartsWith(fileName, response.Content.Headers.ContentDisposition!.FileNameStar);
        using var zip = new ZipArchive(await response.Content.ReadAsStreamAsync());
        var files = zip.Entries.ToDictionary(e => e.FullName, e => new StreamReader(e.Open()).ReadToEnd());

        Assert.Contains(readme, files.Keys);
        Assert.Contains("ana@kanbular.dev", files[account]);
        var project = Assert.Single(files, f => f.Key.StartsWith(projects));
        Assert.EndsWith($"-{main}.json", project.Key);
        Assert.Contains($"\"{column}\"", project.Value);
        Assert.Contains("Pagar a conta", project.Value);
        Assert.DoesNotContain("\"tarefas\"", project.Value);
    }

    [Theory]
    [InlineData(null, "Senha incorreta")]
    [InlineData("en", "Incorrect password")]
    [InlineData("es-AR,es;q=0.9,en;q=0.8", "Contraseña incorrecta")]
    [InlineData("ja", "Senha incorreta")]
    public async Task Errors_come_in_the_language_the_site_asks_for(string? language, string message)
    {
        using var factory = new KanbularApiFactory();
        var ana = await RegisterAsync(factory, "Ana");
        if (language is not null) ana.DefaultRequestHeaders.Add("Accept-Language", language);

        var response = await ana.PutAsJsonAsync("/api/auth/me/email", new { newEmail = "nova@kanbular.dev", password = "errada" });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains(message, JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement.GetProperty("detail").GetString());
    }

    private static async Task CreateTaskAsync(HttpClient browser, string title)
    {
        var project = (await browser.GetFromJsonAsync<List<ProjectResponse>>("/api/projects"))!.Single();
        (await browser.PostAsJsonAsync("/api/tasks", new CreateTaskRequest(project.Id, title, "", "low"))).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task The_copy_needs_login_and_has_a_limit()
    {
        using var factory = new KanbularApiFactory();
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateBrowser().GetAsync("/api/auth/me/export")).StatusCode);

        var ana = await RegisterAsync(factory, "Ana");
        for (var i = 0; i < DataExportService.MaxPerHour; i++)
            Assert.Equal(HttpStatusCode.OK, (await ana.GetAsync("/api/auth/me/export")).StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await ana.GetAsync("/api/auth/me/export")).StatusCode);
    }

    [Theory]
    [InlineData("/api/tasks/search?q=a%00b")]
    [InlineData("/api/templates?search=%00")]
    [InlineData("/api/templates?category=%00")]
    public async Task A_null_character_in_the_address_is_refused_and_not_a_crash(string url)
    {
        using var factory = new KanbularApiFactory();
        var ana = await RegisterAsync(factory, "Ana");

        Assert.Equal(HttpStatusCode.BadRequest, (await ana.GetAsync(url)).StatusCode);
    }
}
