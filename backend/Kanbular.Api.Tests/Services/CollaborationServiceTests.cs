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
}
