using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Rules;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Tests.Services;

// Os templates do próprio Kanbular: o catálogo e a publicação quando a API sobe
public class OfficialTemplatesTests
{
    private static OfficialTemplate Official(string key, string title, string category = "personal") => new(key, new(
        title, "Um resumo", category, "teal", "solid", true,
        [new(null, "Hoje", [new("Ler", "10 páginas", "low")]), new("done", "Concluído", [])]));

    [Fact]
    public void The_catalog_is_valid_and_covers_every_category()
    {
        Assert.All(OfficialTemplates.All, t => Assert.Null(TemplateRules.Validate(t.Content)));
        Assert.All(OfficialTemplates.All, t => Assert.InRange(t.Key.Length, 1, 40));
        Assert.Equal(OfficialTemplates.All.Count, OfficialTemplates.All.Select(t => t.Key).Distinct().Count());
        Assert.Empty(TemplateRules.Categories.Except(OfficialTemplates.All.Select(t => t.Content.Category)));
    }

    // Os travados mostram o "Só modificar" no Marketplace. Neles não dá pra criar
    // tarefas nem mexer nas colunas, então nenhum texto pode pedir isso
    [Fact]
    public void Some_official_template_is_locked_and_never_asks_for_what_it_blocks()
    {
        var locked = OfficialTemplates.All.Where(t => !t.Content.AllowNewTasks).ToList();

        Assert.NotEmpty(locked);
        Assert.All(locked.SelectMany(t => t.Content.Columns).SelectMany(c => c.Tasks), t =>
            Assert.DoesNotMatch(@"(?i)\b(crie|criar|adicione|renomeie)\b", $"{t.Title} {t.Description}"));
    }

    [Fact]
    public async Task Using_a_locked_official_template_gives_a_locked_copy()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();
        await database.Templates().SyncOfficialsAsync(OfficialTemplates.All);
        var locked = (await database.Templates().ListAsync(ana)).Items.First(t => !t.AllowNewTasks);

        Assert.True((await database.Templates().UseAsync(ana, locked.Id)).TasksLocked);
    }

    [Fact]
    public async Task Publishing_shows_the_catalog_in_order_signed_by_Kanbular_and_with_no_fake_numbers()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();

        await database.Templates().SyncOfficialsAsync(OfficialTemplates.All);

        var page = await database.Templates().ListAsync(ana);
        Assert.Equal(OfficialTemplates.All.Select(t => t.Content.Title), page.Items.Select(t => t.Title));
        Assert.All(page.Items, t =>
        {
            Assert.Equal(("Kanbular", true, false), (t.Author.Name, t.Official, t.Mine));
            Assert.Equal((0, 0, 0), (t.Likes, t.Uses, t.Comments));
        });
        Assert.Empty((await database.Templates().ListAsync(ana, mine: true)).Items);
    }

    [Fact]
    public async Task Publishing_again_changes_nothing()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();
        await database.Templates().SyncOfficialsAsync(OfficialTemplates.All);

        async Task<string> Snapshot()
        {
            using var db = database.CreateContext();
            var columns = await db.Set<TemplateColumn>().OrderBy(c => c.Id).Select(c => $"{c.Id}{c.Key}").ToListAsync();
            var templates = await db.Templates.OrderBy(t => t.Id).Select(t => new { t.Id, t.UpdatedAt }).ToListAsync();
            return string.Join(",", columns) + string.Join(",", templates);
        }

        var before = await Snapshot();
        await database.Templates().SyncOfficialsAsync(OfficialTemplates.All);
        Assert.Equal(before, await Snapshot());
    }

    [Fact]
    public async Task Changing_the_catalog_updates_in_place_and_removes_what_left_without_touching_the_community()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();
        await database.Templates().SyncOfficialsAsync([Official("a", "Primeiro"), Official("b", "Segundo")]);
        var id = (await database.Templates().ListAsync(ana, "primeiro")).Items.Single().Id;
        await database.Templates().SetLikeAsync(ana, id, true);
        await database.Templates().CreateAsync(ana, Official("x", "Da Ana").Content);

        await database.Templates().SyncOfficialsAsync([Official("a", "Primeiro, melhorado")]);

        var items = (await database.Templates().ListAsync(ana)).Items;
        Assert.Equal(["Da Ana", "Primeiro, melhorado"], items.Select(t => t.Title).Order());
        var official = items.Single(t => t.Official);
        Assert.Equal((id, 1), (official.Id, official.Likes));
        Assert.Equal([1, 0], official.Columns.Select(c => c.Tasks));
    }

    [Fact]
    public async Task Anyone_uses_an_official_template_but_nobody_edits_or_deletes_it()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();
        await database.Templates().SyncOfficialsAsync([Official("a", "Oficial")]);
        var id = (await database.Templates().ListAsync(ana)).Items.Single().Id;

        var project = await database.Templates().UseAsync(ana, id);

        Assert.Equal(("Oficial", true, false), (project.Name, project.FromTemplate, project.TasksLocked));
        Assert.Equal(1, (await database.Templates().GetAsync(ana, id)).Card.Uses);
        await Assert.ThrowsAsync<NotFoundException>(() =>
            database.Templates().UpdateAsync(ana, id, Official("a", "Meu agora").Content));
        await Assert.ThrowsAsync<NotFoundException>(() => database.Templates().DeleteAsync(ana, id));
    }
}
