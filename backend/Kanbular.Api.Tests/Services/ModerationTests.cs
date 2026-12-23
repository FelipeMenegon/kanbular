using Kanbular.Api.Dtos;
using Kanbular.Api.Errors;
using Kanbular.Api.Rules;
using Kanbular.Api.Tests.Helpers;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Tests.Services;

// O filtro de conteúdo pesado, em cada lugar que passa por ele
public class ModerationTests
{
    private static readonly string Photo = "data:image/png;base64," + Convert.ToBase64String([0x89, 0x50, 0x4E, 0x47, 1, 2, 3, 4]);

    private static SaveTemplateRequest Template(string title = "Rotina") => new(
        title, "Resumo", "personal", "teal", "solid", true, [new(null, "Hoje", [new("Ler", "10 páginas", "low")])]);

    private static async Task<List<(int? CommentId, int? ReporterId, string Reason)>> ReportsAsync(TestDatabase database)
    {
        using var db = database.CreateContext();
        return (await db.TemplateReports.OrderBy(r => r.Id).ToListAsync())
            .Select(r => (r.CommentId, r.ReporterId, r.Reason)).ToList();
    }

    private static async Task RefusedAsync(string message, Func<Task> action) =>
        Assert.Equal(message, (await Assert.ThrowsAsync<BadRequestException>(action)).Message);

    [Fact]
    public async Task Without_a_key_nothing_leaves_the_server()
    {
        var openAi = new FakeModeration { Scores = new() { ["sexual"] = 1 } };

        Assert.Equal(Verdict.Clean, (await openAi.Moderator(key: "").CheckTextAsync("texto")).Verdict);
        Assert.Empty(openAi.Requests);
    }

    [Fact]
    public async Task Long_text_goes_in_pieces_and_nothing_is_lost()
    {
        var openAi = new FakeModeration();
        var texts = new[] { "título", new string('a', 2500), "", "fim" };

        await openAi.Moderator().CheckTextAsync(texts);

        var pieces = Assert.Single(openAi.Requests).GetProperty("input").EnumerateArray().Select(i => i.GetString()!).ToList();
        Assert.All(pieces, p => Assert.InRange(p.Length, 1, 300));
        Assert.Equal(string.Concat(texts), string.Concat(pieces).Replace("\n", ""));
    }

    [Fact]
    public async Task Heavy_templates_and_comments_are_refused()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();
        var id = (await database.Templates().CreateAsync(ana, Template())).Card.Id;
        var openAi = new FakeModeration { Scores = new() { ["sexual"] = 0.95 } };

        // a mensagem diz o motivo, e não só "tente de novo"
        const string template = "O template não foi publicado: parece ter conteúdo sexual.";
        await RefusedAsync(template, () => database.Templates(openAi).CreateAsync(ana, Template()));
        await RefusedAsync(template, () => database.Templates(openAi).UpdateAsync(ana, id, Template("Outro")));
        await RefusedAsync("O comentário não foi publicado: parece ter conteúdo sexual.",
            () => database.Templates(openAi).AddCommentAsync(ana, id, "Oi"));

        Assert.Equal("Rotina", Assert.Single((await database.Templates().ListAsync(ana)).Items).Title);
        Assert.Empty(await database.Templates().ListCommentsAsync(ana, id));
        Assert.Empty(await ReportsAsync(database));
        // o quadro inteiro é conferido, não só o título
        Assert.Contains("10 páginas", openAi.Requests[0].GetProperty("input")[0].GetString());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task In_doubt_or_without_an_answer_it_is_published_and_waits_in_the_panel(bool down)
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();
        var openAi = new FakeModeration { Scores = new() { ["sexual"] = 0.3 }, Down = down };

        var id = (await database.Templates(openAi).CreateAsync(ana, Template())).Card.Id;
        var comment = await database.Templates(openAi).AddCommentAsync(ana, id, "Oi");
        await database.Templates(openAi).UpdateAsync(ana, id, Template("Outro"));

        // editar não empilha outra do mesmo template
        Assert.Equal(
            [(comment.Id, null, TemplateRules.AutomaticReason), (null, null, TemplateRules.AutomaticReason)],
            await ReportsAsync(database));

        // corrigiu: a do template sai sozinha
        await database.Templates(new FakeModeration()).UpdateAsync(ana, id, Template());
        Assert.Equal(comment.Id, Assert.Single(await ReportsAsync(database)).CommentId);
    }

    [Fact]
    public void Nobody_can_report_as_if_they_were_the_filter() =>
        Assert.NotNull(TemplateRules.ValidateReport(TemplateRules.AutomaticReason, null));

    [Fact]
    public async Task A_heavy_name_or_photo_is_refused()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();
        var openAi = new FakeModeration { Scores = new() { ["sexual"] = 0.95 } };

        const string name = "Esse nome não é permitido: parece ter conteúdo sexual. Escolha outro.";
        await RefusedAsync(name, () =>
            database.Auth(openAi).RegisterAsync(new RegisterRequest("Pesado", "bia@kanbular.dev", "senha123!")));
        await RefusedAsync(name, () =>
            database.Auth(openAi).UpdateProfileAsync(ana, new UpdateProfileRequest("Ana", DisplayName: "Pesado")));
        await RefusedAsync("Essa imagem não é permitida: parece ter conteúdo sexual. Escolha outra.", () =>
            database.Auth(openAi).UpdateProfileAsync(ana, new UpdateProfileRequest("Ana", Photo: Photo)));

        // pelo Google a pessoa não escolheu o nome ali: entra com o do e-mail
        Assert.Equal("caio", (await database.Auth(openAi).FindOrCreateGoogleUserAsync("caio@gmail.com", "Pesado")).User.Name);
        Assert.Null((await database.Auth().FindAsync(ana))!.Photo);
    }

    private static FormFile File(string name, byte[] data) => new(new MemoryStream(data), 0, data.Length, "file", name);
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 1, 2, 3, 4];

    [Fact]
    public async Task Images_in_a_task_are_checked_and_other_files_are_not()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();
        var project = (await database.Projects().GetAllAsync(ana))[0].Id;
        var task = (await database.Tasks().CreateAsync(ana, new CreateTaskRequest(project, "Relatório", "", "low"))).Tasks![0].Id;
        var openAi = new FakeModeration { Scores = new() { ["sexual"] = 0.2 } }; // na dúvida também não entra

        const string message = "Essa imagem não é permitida: parece ter conteúdo sexual. Escolha outra.";
        await RefusedAsync(message, () => database.Attachments(openAi).UploadAsync(ana, task, File("a.png", Png)));
        await RefusedAsync(message, () => database.Attachments(openAi).UploadInlineAsync(ana, File("a.png", Png)));
        await RefusedAsync("Não deu para conferir a imagem agora. Tente de novo em alguns minutos.",
            () => database.Attachments(new FakeModeration { Down = true }).UploadAsync(ana, task, File("a.png", Png)));
        await RefusedAsync("Não deu para abrir essa imagem. Escolha outra.",
            () => database.Attachments(new FakeModeration { ImageError = "image_parse_error" }).UploadAsync(ana, task, File("a.png", Png)));

        openAi.Requests.Clear();
        await database.Attachments(openAi).UploadAsync(ana, task, File("nota.txt", [65]));
        // quem não é do projeto não faz a imagem ir pra OpenAI
        var bia = await database.AddUserAsync("bia@kanbular.dev");
        await Assert.ThrowsAsync<NotFoundException>(() => database.Attachments(openAi).UploadAsync(bia, task, File("a.png", Png)));
        Assert.Empty(openAi.Requests);

        await database.Attachments(new FakeModeration()).UploadAsync(ana, task, File("a.png", Png));
        Assert.Equal(["nota.txt", "a.png"], (await database.Attachments().GetForTaskAsync(ana, task)).Select(a => a.FileName));
    }

    [Fact]
    public async Task A_photo_needs_a_clear_answer_but_a_name_does_not()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();
        var openAi = new FakeModeration { Down = true };

        await Assert.ThrowsAsync<BadRequestException>(() =>
            database.Auth(openAi).UpdateProfileAsync(ana, new UpdateProfileRequest("Ana", Photo: Photo)));
        await database.Auth(openAi).UpdateProfileAsync(ana, new UpdateProfileRequest("Ana Souza"));

        await database.Auth(new FakeModeration()).UpdateProfileAsync(ana, new UpdateProfileRequest("Ana Souza", Photo: Photo));
        openAi.Requests.Clear();
        // nada mudou no nome nem na foto: não pergunta de novo
        await database.Auth(openAi).UpdateProfileAsync(ana, new UpdateProfileRequest("Ana Souza", JobTitle: "Dev", Photo: Photo));
        Assert.Empty(openAi.Requests);
    }
}
