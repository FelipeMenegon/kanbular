using Kanbular.Api.Errors;
using Kanbular.Api.Tests.Helpers;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Tests.Services;

// Convidar pra um projeto: Ana é a dona; Bia e Caio são colaboradores dela.
public class ProjectInviteTests
{
    private static async Task<(int Ana, int Bia, int Caio, int ProjectId)> SeedAsync(TestDatabase database)
    {
        var ana = await database.AddUserAsync("ana@kanbular.dev");
        var bia = await database.AddUserAsync("bia@kanbular.dev");
        var caio = await database.AddUserAsync("caio@kanbular.dev");
        await database.CollaborateAsync(ana, bia);
        await database.CollaborateAsync(caio, ana);
        var project = await database.Projects().CreateAsync(ana, new("Site", "blue", "solid"));
        return (ana, bia, caio, project.Id);
    }

    [Fact]
    public async Task Someone_joins_only_after_accepting()
    {
        using var database = new TestDatabase();
        var (ana, bia, caio, projectId) = await SeedAsync(database);

        await database.Invites().SendAsync(ana, projectId, bia);
        await Assert.ThrowsAsync<NotFoundException>(() => database.Tasks().GetBoardAsync(bia, projectId));

        var invite = Assert.Single(await database.Invites().ListReceivedAsync(bia));
        Assert.Equal(("Site", "Ana"), (invite.ProjectName, invite.Inviter));
        await Assert.ThrowsAsync<NotFoundException>(() => database.Invites().AcceptAsync(caio, invite.Id));

        await database.Invites().AcceptAsync(bia, invite.Id);

        var project = (await database.Projects().GetAllAsync(bia)).Single(p => p.Id == projectId);
        Assert.Equal("member", project.Role);
        Assert.Empty(project.BlockedColumnIds);
        Assert.Empty(await database.Invites().ListReceivedAsync(bia));
        await Assert.ThrowsAsync<NotFoundException>(() => database.Invites().AcceptAsync(bia, invite.Id));
    }

    [Fact]
    public async Task The_same_person_is_not_invited_twice()
    {
        using var database = new TestDatabase();
        var (ana, bia, _, projectId) = await SeedAsync(database);

        await database.Invites().SendAsync(ana, projectId, bia);
        await Assert.ThrowsAsync<ConflictException>(() => database.Invites().SendAsync(ana, projectId, bia));

        await database.Invites().AcceptAsync(bia, (await database.Invites().ListReceivedAsync(bia))[0].Id);
        await Assert.ThrowsAsync<ConflictException>(() => database.Invites().SendAsync(ana, projectId, bia));
    }

    [Fact]
    public async Task Only_collaborators_are_invited_and_never_to_the_main_project()
    {
        using var database = new TestDatabase();
        var (ana, bia, _, projectId) = await SeedAsync(database);
        var stranger = await database.AddUserAsync("davi@kanbular.dev");
        var main = (await database.Projects().GetAllAsync(ana)).Single(p => p.IsMain);

        await Assert.ThrowsAsync<BadRequestException>(() => database.Invites().SendAsync(ana, projectId, stranger));
        await Assert.ThrowsAsync<BadRequestException>(() => database.Invites().SendAsync(ana, main.Id, bia));
        await Assert.ThrowsAsync<NotFoundException>(() => database.Invites().SendAsync(bia, projectId, ana));
    }

    [Fact]
    public async Task An_admin_invites_only_while_the_owner_allows_and_a_member_never_does()
    {
        using var database = new TestDatabase();
        var (ana, bia, caio, projectId) = await SeedAsync(database);
        await database.CollaborateAsync(bia, caio);
        await database.AddMemberAsync(projectId, bia);
        Task SetAsync(bool admin, bool canInvite) => database.Projects()
            .SetMemberPermissionsAsync(ana, projectId, bia, new(admin, [], canInvite));

        // membro comum: nem pedindo a permissão ela passa a valer
        await SetAsync(admin: false, canInvite: true);
        await Assert.ThrowsAsync<ForbiddenException>(() => database.Invites().SendAsync(bia, projectId, caio));

        await SetAsync(admin: true, canInvite: false);
        await Assert.ThrowsAsync<ForbiddenException>(() => database.Invites().SendAsync(bia, projectId, caio));

        await SetAsync(admin: true, canInvite: true);
        await database.Invites().SendAsync(bia, projectId, caio);
        Assert.Single(await database.Invites().ListReceivedAsync(caio));

        // perdeu a permissão: o convite que ela mandou deixa de valer
        await SetAsync(admin: true, canInvite: false);
        Assert.Empty(await database.Invites().ListReceivedAsync(caio));
    }

    [Fact]
    public async Task The_invited_refuses_and_the_owner_cancels()
    {
        using var database = new TestDatabase();
        var (ana, bia, caio, projectId) = await SeedAsync(database);

        await database.Invites().SendAsync(ana, projectId, bia);
        var invite = Assert.Single(await database.Invites().ListReceivedAsync(bia));
        await Assert.ThrowsAsync<NotFoundException>(() => database.Invites().RemoveAsync(caio, invite.Id));
        await database.Invites().RemoveAsync(bia, invite.Id);

        await database.Invites().SendAsync(ana, projectId, bia); // dá pra convidar de novo
        var pending = (await database.Projects().GetAllAsync(ana)).Single(p => p.Id == projectId).Invites;
        await database.Invites().RemoveAsync(ana, Assert.Single(pending).Id);
        Assert.Empty(await database.Invites().ListReceivedAsync(bia));
    }

    [Fact]
    public async Task Ending_the_collaboration_removes_access_and_pending_invites()
    {
        using var database = new TestDatabase();
        var (ana, bia, caio, projectId) = await SeedAsync(database);
        await database.AddMemberAsync(projectId, bia, admin: true, canInvite: true);
        await database.CollaborateAsync(bia, caio);
        await database.Invites().SendAsync(bia, projectId, caio);

        using var db = database.CreateContext();
        var link = await db.Collaborations.SingleAsync(c => c.RequesterId == ana && c.AddresseeId == bia);
        var notifier = new FakeNotifier();
        await database.Collaboration(notifier).RemoveAsync(ana, link.Id);

        Assert.Equal([bia], Assert.Single(notifier.Removed).UserIds);
        Assert.Empty(await database.Invites().ListReceivedAsync(caio)); // o convite era da Bia
        await Assert.ThrowsAsync<NotFoundException>(() => database.Tasks().GetBoardAsync(bia, projectId));
    }
}
