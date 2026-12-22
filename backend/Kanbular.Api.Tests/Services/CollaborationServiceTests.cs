using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kanbular.Api.Tests.Services;

public class CollaborationServiceTests
{
    private static CollaborationService CreateService(TestDatabase database) =>
        new(database.CreateContext(), NullLogger<CollaborationService>.Instance);

    // Ana e Bia, e o código da Bia (pra Ana mandar o pedido)
    private static async Task<(int Ana, int Bia, string BiaCode)> AnaAndBiaAsync(TestDatabase database)
    {
        var ana = await database.AddUserAsync("ana@kanbular.dev");
        var bia = await database.AddUserAsync("bia@kanbular.dev");

        using (var db = database.CreateContext())
        {
            var user = await db.Users.SingleAsync(u => u.Id == bia);
            user.Name = "Bia Lima";
            await db.SaveChangesAsync();
        }

        var code = await CreateService(database).GetCodeAsync(bia);
        return (ana, bia, code.Code);
    }

    [Fact]
    public async Task The_code_is_created_once_and_kept()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();

        var first = await CreateService(database).GetCodeAsync(ana);
        var again = await CreateService(database).GetCodeAsync(ana);

        Assert.Equal(first, again);
    }

    [Fact]
    public async Task A_new_code_replaces_the_old_one()
    {
        using var database = new TestDatabase();
        var (ana, bia, oldCode) = await AnaAndBiaAsync(database);

        var newCode = await CreateService(database).RegenerateCodeAsync(bia);

        Assert.NotEqual(oldCode, newCode.Code);
        await Assert.ThrowsAsync<NotFoundException>(() => CreateService(database).SendRequestAsync(ana, oldCode));
    }

    [Fact]
    public async Task A_request_waits_until_it_is_accepted()
    {
        using var database = new TestDatabase();
        var (ana, bia, biaCode) = await AnaAndBiaAsync(database);

        // digitado do jeito que a pessoa vê: minúsculo e com traço
        var sent = await CreateService(database).SendRequestAsync(ana, biaCode[..4].ToLower() + "-" + biaCode[4..]);
        Assert.Equal("Bia", sent.Name);
        Assert.False(sent.Accepted);

        var forBia = await CreateService(database).GetOverviewAsync(bia);
        Assert.Empty(forBia.Collaborators);
        var request = Assert.Single(forBia.Received);
        Assert.Equal(ana, request.UserId);

        await CreateService(database).AcceptAsync(bia, request.RequestId);

        var forAna = await CreateService(database).GetOverviewAsync(ana);
        Assert.Equal(bia, Assert.Single(forAna.Collaborators).UserId);
        Assert.Empty(forAna.Sent);
    }

    [Fact]
    public async Task Only_who_received_the_request_can_accept_it()
    {
        using var database = new TestDatabase();
        var (ana, _, biaCode) = await AnaAndBiaAsync(database);
        await CreateService(database).SendRequestAsync(ana, biaCode);
        var requestId = (await CreateService(database).GetOverviewAsync(ana)).Sent[0].RequestId;

        await Assert.ThrowsAsync<NotFoundException>(() => CreateService(database).AcceptAsync(ana, requestId));
    }

    [Fact]
    public async Task Sending_twice_is_a_conflict()
    {
        using var database = new TestDatabase();
        var (ana, _, biaCode) = await AnaAndBiaAsync(database);
        await CreateService(database).SendRequestAsync(ana, biaCode);

        await Assert.ThrowsAsync<ConflictException>(() => CreateService(database).SendRequestAsync(ana, biaCode));
    }

    [Fact]
    public async Task If_both_ask_each_other_they_become_collaborators()
    {
        using var database = new TestDatabase();
        var (ana, bia, biaCode) = await AnaAndBiaAsync(database);
        var anaCode = (await CreateService(database).GetCodeAsync(ana)).Code;
        await CreateService(database).SendRequestAsync(ana, biaCode);

        var sent = await CreateService(database).SendRequestAsync(bia, anaCode);

        Assert.True(sent.Accepted);
        Assert.Single((await CreateService(database).GetOverviewAsync(ana)).Collaborators);
    }

    [Fact]
    public async Task Your_own_code_cannot_be_added()
    {
        using var database = new TestDatabase();
        var (_, bia, biaCode) = await AnaAndBiaAsync(database);

        await Assert.ThrowsAsync<BadRequestException>(() => CreateService(database).SendRequestAsync(bia, biaCode));
    }

    [Fact]
    public async Task Refusing_deletes_the_request_and_allows_asking_again()
    {
        using var database = new TestDatabase();
        var (ana, bia, biaCode) = await AnaAndBiaAsync(database);
        await CreateService(database).SendRequestAsync(ana, biaCode);
        var requestId = (await CreateService(database).GetOverviewAsync(bia)).Received[0].RequestId;

        await CreateService(database).RemoveAsync(bia, requestId);

        Assert.Empty((await CreateService(database).GetOverviewAsync(ana)).Sent);
        await CreateService(database).SendRequestAsync(ana, biaCode);
    }

    [Fact]
    public async Task Someone_else_cannot_remove_the_request()
    {
        using var database = new TestDatabase();
        var (ana, _, biaCode) = await AnaAndBiaAsync(database);
        var carla = await database.AddUserAsync("carla@kanbular.dev");
        await CreateService(database).SendRequestAsync(ana, biaCode);
        var requestId = (await CreateService(database).GetOverviewAsync(ana)).Sent[0].RequestId;

        await Assert.ThrowsAsync<NotFoundException>(() => CreateService(database).RemoveAsync(carla, requestId));
    }

    // Ana e Bia colaborando, e um projeto de cada uma com a outra como membro
    private static async Task<(int Ana, int Bia, int RequestId)> CollaboratorsWithProjectsAsync(TestDatabase database)
    {
        var (ana, bia, biaCode) = await AnaAndBiaAsync(database);
        await CreateService(database).SendRequestAsync(ana, biaCode);
        var requestId = (await CreateService(database).GetOverviewAsync(bia)).Received[0].RequestId;
        await CreateService(database).AcceptAsync(bia, requestId);

        using var db = database.CreateContext();
        var anaProject = new Project { OwnerId = ana, Name = "Site da Ana" };
        var biaProject = new Project { OwnerId = bia, Name = "App da Bia" };
        var anaAlone = new Project { OwnerId = ana, Name = "Só da Ana" };
        db.Projects.AddRange(anaProject, biaProject, anaAlone);
        await db.SaveChangesAsync();

        db.ProjectMembers.AddRange(
            new ProjectMember { ProjectId = anaProject.Id, UserId = bia },
            new ProjectMember { ProjectId = biaProject.Id, UserId = ana });
        await db.SaveChangesAsync();

        return (ana, bia, requestId);
    }

    [Fact]
    public async Task A_collaborator_shows_the_projects_in_common()
    {
        using var database = new TestDatabase();
        var (ana, _, _) = await CollaboratorsWithProjectsAsync(database);

        var bia = Assert.Single((await CreateService(database).GetOverviewAsync(ana)).Collaborators);

        // só os dois em comum (o "Só da Ana" fica de fora), em ordem alfabética
        Assert.Collection(bia.Projects,
            p => { Assert.Equal("App da Bia", p.Name); Assert.False(p.Mine); },
            p => { Assert.Equal("Site da Ana", p.Name); Assert.True(p.Mine); });
    }

    [Fact]
    public async Task A_shared_project_tells_who_owns_it_and_since_when_the_person_is_in()
    {
        using var database = new TestDatabase();
        var (ana, bia, _) = await CollaboratorsWithProjectsAsync(database);

        // um projeto da Carla, com Ana e Bia como membros
        var carla = await database.AddUserAsync("carla@kanbular.dev");
        var joined = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        using (var db = database.CreateContext())
        {
            (await db.Users.FindAsync(carla))!.DisplayName = "Carla";
            var project = new Project { OwnerId = carla, Name = "Blog da Carla" };
            db.Projects.Add(project);
            await db.SaveChangesAsync();
            db.ProjectMembers.AddRange(
                new ProjectMember { ProjectId = project.Id, UserId = ana },
                new ProjectMember { ProjectId = project.Id, UserId = bia, AddedAt = joined });
            await db.SaveChangesAsync();
        }

        var shared = Assert.Single((await CreateService(database).GetOverviewAsync(ana)).Collaborators).Projects;

        // o dono é a Carla, mesmo aparecendo na linha da Bia
        var blog = shared.Single(p => p.Name == "Blog da Carla");
        Assert.Equal("Carla", blog.Owner);
        Assert.False(blog.Mine);
        Assert.Equal(joined, blog.MemberSince);

        // as permissões só vêm nos projetos de quem pergunta
        Assert.Empty(blog.BlockedColumnIds);

        // no projeto da própria Bia ela é a dona, não membro
        Assert.Null(shared.Single(p => p.Name == "App da Bia").MemberSince);
    }

    [Fact]
    public async Task Undoing_the_collaboration_removes_both_from_each_others_projects()
    {
        using var database = new TestDatabase();
        var (ana, _, requestId) = await CollaboratorsWithProjectsAsync(database);

        await CreateService(database).RemoveAsync(ana, requestId);

        using var db = database.CreateContext();
        Assert.Empty(await db.ProjectMembers.ToListAsync());
        Assert.Equal(3, await db.Projects.CountAsync()); // os projetos continuam com os donos
    }
}
