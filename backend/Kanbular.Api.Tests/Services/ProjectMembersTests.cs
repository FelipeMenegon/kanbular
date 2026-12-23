using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Tests.Services;

// O que o dono e os admins fazem com as pessoas do projeto: permissões e remoção.
public class ProjectMembersTests
{
    private static ProjectService CreateService(TestDatabase database) =>
        database.Projects();

    // projeto da Ana, com a Bia como membro
    private static async Task<(int Ana, int Bia, ProjectResponse Project)> SharedProjectAsync(TestDatabase database)
    {
        var ana = await database.AddUserAsync("ana@kanbular.dev");
        var bia = await database.AddUserAsync("bia@kanbular.dev");
        var project = await CreateService(database).CreateAsync(ana, new("Site", "blue", "solid"));

        using var db = database.CreateContext();
        db.ProjectMembers.Add(new ProjectMember { ProjectId = project.Id, UserId = bia });
        await db.SaveChangesAsync();

        return (ana, bia, project);
    }

    [Fact]
    public async Task Clicking_twice_on_transfer_passes_the_project_only_once()
    {
        using var database = new TestDatabase();
        var (ana, bia, project) = await SharedProjectAsync(database);

        await CreateService(database).TransferAsync(ana, project.Id, bia);
        await CreateService(database).TransferAsync(ana, project.Id, bia);

        using var db = database.CreateContext();
        Assert.Equal(bia, (await db.Projects.SingleAsync(p => p.Id == project.Id)).OwnerId);
        Assert.Equal(ana, (await db.ProjectMembers.SingleAsync(m => m.ProjectId == project.Id)).UserId);
    }

    private static async Task<List<int>> BlockedAsync(TestDatabase database)
    {
        using var db = database.CreateContext();
        return await db.MemberBlockedColumns.Select(b => b.ColumnId).OrderBy(id => id).ToListAsync();
    }

    [Fact]
    public async Task The_admin_replaces_the_columns_a_member_cannot_touch()
    {
        using var database = new TestDatabase();
        var (ana, bia, project) = await SharedProjectAsync(database);
        var ids = project.Columns.Select(c => c.Id).ToList();

        await CreateService(database).SetMemberPermissionsAsync(ana, project.Id, bia, new(false, [ids[0], ids[1]]));
        await CreateService(database).SetMemberPermissionsAsync(ana, project.Id, bia, new(false, [ids[1], ids[2]]));
        Assert.Equal([ids[1], ids[2]], await BlockedAsync(database));

        await CreateService(database).SetMemberPermissionsAsync(ana, project.Id, bia, new(false, []));
        Assert.Empty(await BlockedAsync(database));
    }

    [Fact]
    public async Task A_column_of_another_project_is_refused()
    {
        using var database = new TestDatabase();
        var (ana, bia, project) = await SharedProjectAsync(database);
        var other = await CreateService(database).CreateAsync(ana, new("Outro", "red", "solid"));

        await Assert.ThrowsAsync<BadRequestException>(() => CreateService(database)
            .SetMemberPermissionsAsync(ana, project.Id, bia, new(false, [other.Columns[0].Id])));
    }

    [Fact]
    public async Task A_member_cannot_change_permissions_or_remove_people()
    {
        using var database = new TestDatabase();
        var (_, bia, project) = await SharedProjectAsync(database);

        await Assert.ThrowsAsync<NotFoundException>(() => CreateService(database)
            .SetMemberPermissionsAsync(bia, project.Id, bia, new(false, [])));
        await Assert.ThrowsAsync<NotFoundException>(() => CreateService(database)
            .RemoveMemberAsync(bia, project.Id, bia));
    }

    [Fact]
    public async Task Removing_a_member_also_deletes_the_permissions()
    {
        using var database = new TestDatabase();
        var (ana, bia, project) = await SharedProjectAsync(database);
        await CreateService(database).SetMemberPermissionsAsync(ana, project.Id, bia, new(false, [project.Columns[0].Id]));

        await CreateService(database).RemoveMemberAsync(ana, project.Id, bia);

        using var db = database.CreateContext();
        Assert.Empty(await db.ProjectMembers.ToListAsync());
        Assert.Empty(await BlockedAsync(database));
        await Assert.ThrowsAsync<NotFoundException>(() => CreateService(database)
            .RemoveMemberAsync(ana, project.Id, bia));
    }

    [Fact]
    public async Task Deleting_a_column_also_deletes_its_blocks()
    {
        using var database = new TestDatabase();
        var (ana, bia, project) = await SharedProjectAsync(database);
        var column = project.Columns[0].Id;
        await CreateService(database).SetMemberPermissionsAsync(ana, project.Id, bia, new(false, [column]));

        await CreateService(database).DeleteColumnAsync(ana, project.Id, column, moveTo: null);

        Assert.Empty(await BlockedAsync(database));
    }

    [Fact]
    public async Task Making_someone_admin_clears_the_blocked_columns()
    {
        using var database = new TestDatabase();
        var (ana, bia, project) = await SharedProjectAsync(database);
        var column = project.Columns[0].Id;
        await CreateService(database).SetMemberPermissionsAsync(ana, project.Id, bia, new(false, [column]));

        await CreateService(database).SetMemberPermissionsAsync(ana, project.Id, bia, new(true, [column]));

        using var db = database.CreateContext();
        Assert.True((await db.ProjectMembers.SingleAsync()).IsAdmin);
        Assert.Empty(await BlockedAsync(database));

        await CreateService(database).SetMemberPermissionsAsync(ana, project.Id, bia, new(false, []));
        await Assert.ThrowsAsync<NotFoundException>(() => CreateService(database)
            .RemoveMemberAsync(bia, project.Id, bia)); // deixou de ser admin
    }

    [Fact]
    public async Task An_admin_manages_members_but_not_admins()
    {
        using var database = new TestDatabase();
        var (ana, bia, project) = await SharedProjectAsync(database);
        var caio = await database.AddUserAsync("caio@kanbular.dev");
        using (var db = database.CreateContext())
        {
            db.ProjectMembers.Add(new ProjectMember { ProjectId = project.Id, UserId = caio });
            await db.SaveChangesAsync();
        }
        await CreateService(database).SetMemberPermissionsAsync(ana, project.Id, bia, new(true, []));

        // bloqueia uma coluna do Caio, mas não dá admin pra ele
        await CreateService(database)
            .SetMemberPermissionsAsync(bia, project.Id, caio, new(false, [project.Columns[0].Id]));
        await Assert.ThrowsAsync<BadRequestException>(() => CreateService(database)
            .SetMemberPermissionsAsync(bia, project.Id, caio, new(true, [])));

        // outro admin, e o dono, ficam fora do alcance dela
        await CreateService(database).SetMemberPermissionsAsync(ana, project.Id, caio, new(true, []));
        await Assert.ThrowsAsync<BadRequestException>(() => CreateService(database)
            .RemoveMemberAsync(bia, project.Id, caio));
        await Assert.ThrowsAsync<NotFoundException>(() => CreateService(database)
            .RemoveMemberAsync(bia, project.Id, ana));

        await CreateService(database).SetMemberPermissionsAsync(ana, project.Id, caio, new(false, []));
        await CreateService(database).RemoveMemberAsync(bia, project.Id, caio);
    }
}
