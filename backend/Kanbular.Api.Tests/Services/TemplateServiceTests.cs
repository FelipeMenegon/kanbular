using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Rules;
using Kanbular.Api.Tests.Helpers;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Tests.Services;

public class TemplateServiceTests
{
    // duas colunas: uma criada pela pessoa (sem Key) e a "Concluído" padrão
    private static SaveTemplateRequest Request(string title = "Mudar de vida", bool allowNewTasks = true) => new(
        title, "Hábitos para recomeçar", "personal", "teal", "solid", allowNewTasks,
        [
            new(null, "Hoje", [new("Beber água", "2 litros", "high"), new("Caminhar", "", "low"), new("Ler", "", "low")]),
            new("done", "Concluído", []),
        ]);

    private static async Task<int> PublishAsync(TestDatabase database, int ownerId, bool allowNewTasks = true) =>
        (await database.Templates().CreateAsync(ownerId, Request(allowNewTasks: allowNewTasks))).Card.Id;

    private static async Task<(TestDatabase Database, int Ana, int Bia)> StartAsync()
    {
        var database = new TestDatabase();
        return (database, await database.AddUserAsync("ana@kanbular.dev"), await database.AddUserAsync("bia@kanbular.dev"));
    }

    // ---------- usar ----------

    [Fact]
    public async Task Using_a_template_creates_a_project_with_the_same_board_in_the_same_order()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var id = await PublishAsync(database, ana);

        var project = await database.Templates().UseAsync(bia, id);
        var board = await database.Tasks().GetBoardAsync(bia, project.Id);

        Assert.Equal(("Mudar de vida", "teal", "solid", "owner"), (project.Name, project.Color, project.Style, project.Role));
        Assert.Equal(["Hoje", "Concluído"], board.Columns.Select(c => c.Name));
        Assert.Equal("done", board.Columns[1].Key);
        // "manual": por data, a ordem do criador se perderia
        Assert.All(board.Columns, c => Assert.Equal("manual", c.Sort));
        Assert.Equal(["Beber água", "Caminhar", "Ler"], board.Tasks.OrderBy(t => t.Position).Select(t => t.Title));
        Assert.All(board.Tasks, t => Assert.Equal(board.Columns[0].Key, t.Status));
        Assert.Equal(("2 litros", "high"), (board.Tasks[0].Description, board.Tasks[0].Priority));

        using var db = database.CreateContext();
        Assert.Equal(3, await db.TaskEvents.CountAsync(e => e.ProjectId == project.Id && e.FromStatus == null));
    }

    [Fact]
    public async Task Copies_do_not_affect_each_other_or_the_template()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var id = await PublishAsync(database, ana);
        var first = await database.Templates().UseAsync(bia, id);
        var second = await database.Templates().UseAsync(ana, id);

        var task = (await database.Tasks().GetAllAsync(bia, first.Id))[0];
        await database.Tasks().UpdateAsync(bia, task.Id, new(Title: "Mudei"));

        Assert.DoesNotContain(await database.Tasks().GetAllAsync(ana, second.Id), t => t.Title == "Mudei");
        Assert.Equal("Beber água", (await database.Templates().GetAsync(ana, id)).Columns[0].Tasks[0].Title);
    }

    [Fact]
    public async Task Editing_or_deleting_the_template_leaves_the_copies_alone()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var id = await PublishAsync(database, ana);
        var copy = await database.Templates().UseAsync(bia, id);

        await database.Templates().UpdateAsync(ana, id, Request("Outro nome") with { Columns = [new(null, "Só uma", [])] });
        await database.Templates().DeleteAsync(ana, id);

        var board = await database.Tasks().GetBoardAsync(bia, copy.Id);
        Assert.Equal((2, 3), (board.Columns.Count, board.Tasks.Count));
    }

    [Fact]
    public async Task Only_copies_are_marked_as_coming_from_a_template()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var copy = await database.Templates().UseAsync(bia, await PublishAsync(database, ana));
        var own = await database.Projects().CreateAsync(bia, new("Do zero", "purple", "gradient"));

        Assert.True(copy.FromTemplate);
        Assert.False(own.FromTemplate);
    }

    // ---------- a trava ----------

    [Fact]
    public async Task In_a_locked_copy_nobody_creates_tasks_or_changes_columns()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var admin = await database.AddUserAsync("carla@kanbular.dev");
        var member = await database.AddUserAsync("duda@kanbular.dev");
        var project = await database.Templates().UseAsync(bia, await PublishAsync(database, ana, allowNewTasks: false));
        await database.AddMemberAsync(project.Id, admin, admin: true);
        await database.AddMemberAsync(project.Id, member);
        var column = project.Columns[0].Id;

        Assert.True(project.TasksLocked);
        foreach (var user in new[] { bia, admin, member })
        {
            await Assert.ThrowsAsync<ForbiddenException>(() =>
                database.Tasks().CreateAsync(user, new(project.Id, "Nova", "", "low")));
            await Assert.ThrowsAsync<ForbiddenException>(() =>
                database.Projects().CreateColumnAsync(user, project.Id, new("Nova", "gray")));
            await Assert.ThrowsAsync<ForbiddenException>(() =>
                database.Projects().UpdateColumnAsync(user, project.Id, column, new("Outra", "gray")));
            await Assert.ThrowsAsync<ForbiddenException>(() =>
                database.Projects().DeleteColumnAsync(user, project.Id, column, null));
        }

        Assert.Equal(3, (await database.Tasks().GetAllAsync(bia, project.Id)).Count);
    }

    [Fact]
    public async Task In_a_locked_copy_tasks_can_still_be_moved_edited_and_sorted()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var member = await database.AddUserAsync("duda@kanbular.dev");
        var project = await database.Templates().UseAsync(bia, await PublishAsync(database, ana, allowNewTasks: false));
        await database.AddMemberAsync(project.Id, member);
        var task = (await database.Tasks().GetAllAsync(bia, project.Id))[0];

        await database.Tasks().UpdateAsync(bia, task.Id, new(Title: "3 litros", Priority: "low"));
        await database.Tasks().MoveAsync(member, task.Id, new("done"));
        await database.Projects().SortColumnAsync(bia, project.Id, project.Columns[0].Id, "oldest");

        var saved = (await database.Tasks().GetAllAsync(bia, project.Id)).Single(t => t.Id == task.Id);
        Assert.Equal(("3 litros", "low", "done"), (saved.Title, saved.Priority, saved.Status));
    }

    [Fact]
    public async Task The_lock_does_not_apply_to_an_open_template_or_to_the_creator()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var open = await database.Templates().UseAsync(bia, await PublishAsync(database, ana));
        var own = await database.Templates().UseAsync(ana, await PublishAsync(database, ana, allowNewTasks: false));

        await database.Tasks().CreateAsync(bia, new(open.Id, "Nova", "", "low"));
        await database.Tasks().CreateAsync(ana, new(own.Id, "Nova", "", "low"));
        await database.Projects().CreateColumnAsync(ana, own.Id, new("Nova", "gray"));
    }

    // ---------- editar e excluir ----------

    [Fact]
    public async Task Editing_replaces_the_whole_board()
    {
        var (database, ana, _) = await StartAsync();
        using var __ = database;
        var id = await PublishAsync(database, ana);

        var saved = await database.Templates().UpdateAsync(ana, id, Request("Novo") with
        {
            Columns = [new("todo", "A Fazer", [new("Única", "", "medium")])],
        });

        Assert.Equal("Novo", saved.Card.Title);
        Assert.Equal("Única", Assert.Single(Assert.Single(saved.Columns).Tasks).Title);

        // as antigas saíram do banco, não ficaram soltas
        using var db = database.CreateContext();
        Assert.Equal((1, 1), (await db.Set<TemplateColumn>().CountAsync(), await db.Set<TemplateTask>().CountAsync()));
    }

    [Fact]
    public async Task Only_the_creator_edits_and_deletes()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var id = await PublishAsync(database, ana);

        await Assert.ThrowsAsync<NotFoundException>(() => database.Templates().UpdateAsync(bia, id, Request("Meu agora")));
        await Assert.ThrowsAsync<NotFoundException>(() => database.Templates().DeleteAsync(bia, id));
        Assert.Equal("Mudar de vida", (await database.Templates().GetAsync(bia, id)).Card.Title);
    }

    [Fact]
    public async Task A_default_column_key_is_used_once_and_unknown_keys_are_replaced()
    {
        var (database, ana, _) = await StartAsync();
        using var __ = database;

        var saved = await database.Templates().CreateAsync(ana, Request() with
        {
            Columns = [new("done", "Um", []), new("done", "Dois", []), new("inventada", "Três", [])],
        });

        Assert.Equal("done", saved.Columns[0].Key);
        Assert.DoesNotContain("inventada", saved.Columns.Select(c => c.Key));
        Assert.Equal(3, saved.Columns.Select(c => c.Key).Distinct().Count());
    }

    // ---------- comunidade ----------

    [Fact]
    public async Task Likes_and_uses_count_people_not_clicks()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var id = await PublishAsync(database, ana);

        for (var i = 0; i < 2; i++)
        {
            await database.Templates().SetLikeAsync(bia, id, true);
            await database.Templates().UseAsync(bia, id);
            await database.Templates().UseAsync(ana, id); // o criador não conta
        }

        var seenByBia = (await database.Templates().GetAsync(bia, id)).Card;
        var seenByAna = (await database.Templates().GetAsync(ana, id)).Card;
        Assert.Equal((1, 1, true, false), (seenByBia.Likes, seenByBia.Uses, seenByBia.Liked, seenByBia.Mine));
        Assert.Equal((false, true), (seenByAna.Liked, seenByAna.Mine));

        await database.Templates().SetLikeAsync(bia, id, false);
        await database.Templates().SetLikeAsync(bia, id, false);
        Assert.Equal(0, (await database.Templates().GetAsync(bia, id)).Card.Likes);
    }

    [Fact]
    public async Task The_list_searches_filters_and_sorts()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var templates = database.Templates();
        var health = (await templates.CreateAsync(ana, Request("Saúde em dia") with { Category = "health" })).Card.Id;
        var study = (await templates.CreateAsync(ana, Request("Passar no vestibular") with { Category = "studies" })).Card.Id;
        var mine = (await templates.CreateAsync(bia, Request("Casa nova") with { Category = "home" })).Card.Id;
        await templates.UseAsync(bia, health);
        await templates.SetLikeAsync(bia, study, true);

        async Task<int[]> Ids(string? search = null, string? category = null, string? sort = null, bool only = false) =>
            (await database.Templates().ListAsync(bia, search, category, sort, only)).Items.Select(t => t.Id).ToArray();

        Assert.Equal([health, study, mine], await Ids());
        Assert.Equal([study, mine, health], await Ids(sort: "likes"));
        Assert.Equal([mine, study, health], await Ids(sort: "newest"));
        Assert.Equal([health], await Ids(search: " SAUDE "));
        Assert.Equal([study], await Ids(category: "studies"));
        Assert.Equal([mine], await Ids(only: true));
        // % e _ são texto comum, não curingas do banco
        Assert.Empty(await Ids(search: "%"));

        var card = (await database.Templates().ListAsync(bia, "saude")).Items.Single();
        Assert.Equal([new("Hoje", 3), new TemplateColumnSummary("Concluído", 0)], card.Columns);
    }

    [Fact]
    public async Task The_list_comes_in_pages()
    {
        var (database, ana, _) = await StartAsync();
        using var __ = database;
        // uma pessoa por template: há um limite por dia (SpamRules)
        for (var i = 0; i < 25; i++) await PublishAsync(database, await database.AddUserAsync($"p{i}@kanbular.dev"));

        var first = await database.Templates().ListAsync(ana);
        var second = await database.Templates().ListAsync(ana, page: 1);

        Assert.Equal((24, 25), (first.Items.Count, first.Total));
        Assert.Single(second.Items);
        Assert.Empty((await database.Templates().ListAsync(ana, page: int.MaxValue)).Items);
    }

    [Fact]
    public async Task A_comment_is_deleted_by_its_author_or_by_the_template_creator()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var carla = await database.AddUserAsync("carla@kanbular.dev");
        var id = await PublishAsync(database, ana);
        var other = await PublishAsync(database, carla);
        var first = await database.Templates().AddCommentAsync(bia, id, "  Adorei  ");
        var second = await database.Templates().AddCommentAsync(bia, id, "Me ajudou muito");

        Assert.Equal("Adorei", first.Text);
        var seen = await database.Templates().ListCommentsAsync(carla, id);
        Assert.Equal([second.Id, first.Id], seen.Select(c => c.Id));
        Assert.All(seen, c => Assert.False(c.CanDelete));
        Assert.Equal([first.Id], (await database.Templates().ListCommentsAsync(bia, id, second.Id)).Select(c => c.Id));

        await Assert.ThrowsAsync<NotFoundException>(() => database.Templates().DeleteCommentAsync(carla, id, first.Id));
        // nem passando o próprio template no endereço
        await Assert.ThrowsAsync<NotFoundException>(() => database.Templates().DeleteCommentAsync(carla, other, first.Id));

        await database.Templates().DeleteCommentAsync(bia, id, first.Id);
        await database.Templates().DeleteCommentAsync(ana, id, second.Id);
        Assert.Empty(await database.Templates().ListCommentsAsync(ana, id));
    }

    // ---------- anti-spam ----------

    private static async Task AgeAccountAsync(TestDatabase database, int userId)
    {
        using var db = database.CreateContext();
        var created = DateTime.UtcNow - SpamRules.NewAccountAge;
        await db.Users.Where(u => u.Id == userId).ExecuteUpdateAsync(s => s.SetProperty(u => u.CreatedAt, created));
    }

    [Fact]
    public async Task The_same_comment_is_refused_in_the_same_template_and_after_three_templates()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        await AgeAccountAsync(database, ana);
        var ids = new List<int>();
        for (var i = 0; i < 4; i++) ids.Add(await PublishAsync(database, ana));

        await database.Templates().AddCommentAsync(bia, ids[0], "Adorei!");
        await Assert.ThrowsAsync<BadRequestException>(() => database.Templates().AddCommentAsync(bia, ids[0], " ADOREI "));
        await database.Templates().AddCommentAsync(ana, ids[0], "Adorei!"); // outra pessoa pode

        await database.Templates().AddCommentAsync(bia, ids[1], "Adorei!");
        await database.Templates().AddCommentAsync(bia, ids[2], "Adorei!");
        await Assert.ThrowsAsync<BadRequestException>(() => database.Templates().AddCommentAsync(bia, ids[3], "Adorei!"));
        await database.Templates().AddCommentAsync(bia, ids[3], "Muito útil");
    }

    [Fact]
    public async Task A_new_account_publishes_and_comments_less_per_day()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        for (var i = 0; i < SpamRules.MaxTemplatesPerDayNewAccount; i++) await PublishAsync(database, ana);
        await Assert.ThrowsAsync<BadRequestException>(() => PublishAsync(database, ana));
        await AgeAccountAsync(database, ana);
        var id = await PublishAsync(database, ana);

        for (var i = 0; i < SpamRules.MaxCommentsPerDayNewAccount; i++)
            await database.Templates().AddCommentAsync(bia, id, $"Dica {i}");
        await Assert.ThrowsAsync<BadRequestException>(() => database.Templates().AddCommentAsync(bia, id, "Mais uma"));

        // no dia seguinte volta a poder
        using (var db = database.CreateContext())
        {
            var yesterday = DateTime.UtcNow.AddHours(-25);
            await db.TemplateComments.ExecuteUpdateAsync(s => s.SetProperty(c => c.CreatedAt, yesterday));
        }
        await database.Templates().AddCommentAsync(bia, id, "Mais uma");
    }

    [Fact]
    public async Task A_blocked_account_disappears_from_the_marketplace()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var fromAna = await PublishAsync(database, ana);
        var fromBia = await PublishAsync(database, bia);
        await database.Templates().AddCommentAsync(ana, fromBia, "Oi");

        using (var db = database.CreateContext())
            await db.Users.Where(u => u.Id == ana).ExecuteUpdateAsync(s => s.SetProperty(u => u.BlockedAt, DateTime.UtcNow));

        var card = Assert.Single((await database.Templates().ListAsync(bia)).Items);
        Assert.Equal((fromBia, 0), (card.Id, card.Comments));
        Assert.Empty(await database.Templates().ListCommentsAsync(bia, fromBia));
        await Assert.ThrowsAsync<NotFoundException>(() => database.Templates().UseAsync(bia, fromAna));
    }

    [Fact]
    public async Task Deleting_the_account_takes_its_templates_but_not_the_copies()
    {
        var (database, ana, bia) = await StartAsync();
        using var _ = database;
        var id = await PublishAsync(database, ana);
        await database.Templates().SetLikeAsync(bia, id, true);
        await database.Templates().AddCommentAsync(bia, id, "Oi");
        var copy = await database.Templates().UseAsync(bia, id);

        using (var db = database.CreateContext())
            await database.Auth().RemoveAccountAsync(await db.Users.FirstAsync(u => u.Id == ana));

        Assert.Empty((await database.Templates().ListAsync(bia)).Items);
        Assert.Equal(3, (await database.Tasks().GetAllAsync(bia, copy.Id)).Count);
    }
}
