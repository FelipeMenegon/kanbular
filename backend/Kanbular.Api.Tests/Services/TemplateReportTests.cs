using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Rules;
using Kanbular.Api.Tests.Helpers;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Tests.Services;

// Denúncias do Marketplace, do lado de quem denuncia (o painel está no AdminPanelTests)
public class TemplateReportTests
{
    private static async Task<(int Ana, int Bia, int TemplateId)> StartAsync(TestDatabase database)
    {
        var ana = await database.AddUserAsync("ana@kanbular.dev");
        var bia = await database.AddUserAsync("bia@kanbular.dev");
        var template = await database.Templates().CreateAsync(ana, new(
            "Rotina", "Resumo", "personal", "teal", "solid", true, [new(null, "Hoje", [new("Ler", "", "low")])]));
        return (ana, bia, template.Card.Id);
    }

    [Fact]
    public async Task Reporting_twice_counts_once_and_the_comment_is_another_report()
    {
        using var database = new TestDatabase();
        var (ana, bia, id) = await StartAsync(database);
        var comment = await database.Templates().AddCommentAsync(ana, id, "Clique aqui");

        await database.Templates().ReportAsync(bia, id, null, new("spam"));
        await database.Templates().ReportAsync(bia, id, null, new("illegal"));
        await database.Templates().ReportAsync(bia, id, comment.Id, new("other", " É golpe "));

        using var db = database.CreateContext();
        var reports = await db.TemplateReports.OrderBy(r => r.Id).ToListAsync();
        Assert.Equal(
            [(null, "spam", ""), (comment.Id, "other", "É golpe")],
            reports.Select(r => (r.CommentId, r.Reason, r.Details)));

        await database.Templates().DeleteAsync(ana, id);
        Assert.Equal(0, await db.TemplateReports.CountAsync());
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData("inventado", null)]
    [InlineData("other", " ")]
    public async Task A_report_without_a_reason_is_refused(string? reason, string? details)
    {
        using var database = new TestDatabase();
        var (_, bia, id) = await StartAsync(database);

        await Assert.ThrowsAsync<BadRequestException>(() => database.Templates().ReportAsync(bia, id, null, new(reason, details)));
        await Assert.ThrowsAsync<BadRequestException>(() => database.Templates()
            .ReportAsync(bia, id, null, new("spam", new string('a', TemplateRules.MaxReportLength + 1))));
    }

    [Fact]
    public async Task Nobody_reports_themselves_nor_what_is_from_kanbular_or_does_not_exist()
    {
        using var database = new TestDatabase();
        var (ana, bia, id) = await StartAsync(database);
        var comment = await database.Templates().AddCommentAsync(bia, id, "Oi");
        int officialId;
        using (var db = database.CreateContext())
        {
            var official = new Template { Title = "Oficial", Summary = "a", Category = "work", OwnerId = null };
            db.Templates.Add(official);
            await db.SaveChangesAsync();
            officialId = official.Id;
        }

        await RefusedAsync<BadRequestException>(ana, id, null);
        await RefusedAsync<BadRequestException>(bia, id, comment.Id);
        await RefusedAsync<BadRequestException>(bia, officialId, null);
        await RefusedAsync<NotFoundException>(bia, 999, null);
        await RefusedAsync<NotFoundException>(ana, officialId, comment.Id); // comentário de outro template

        Task RefusedAsync<T>(int user, int template, int? commentId) where T : Exception =>
            Assert.ThrowsAsync<T>(() => database.Templates().ReportAsync(user, template, commentId, new("spam")));
    }

    [Fact]
    public async Task The_report_stays_without_a_name_when_the_reporter_deletes_the_account()
    {
        using var database = new TestDatabase();
        var (_, bia, id) = await StartAsync(database);
        await database.Templates().ReportAsync(bia, id, null, new("spam"));

        using var db = database.CreateContext();
        await db.Users.Where(u => u.Id == bia).ExecuteDeleteAsync();

        Assert.Null((await db.TemplateReports.SingleAsync()).ReporterId);
    }
}
