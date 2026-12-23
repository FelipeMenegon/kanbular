using System.Net;
using System.Net.Http.Json;
using System.Threading.Channels;
using Kanbular.Api.Dtos;
using Kanbular.Api.Realtime;
using Kanbular.Api.Tests.Helpers;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.SignalR.Client;

namespace Kanbular.Api.Tests.Api;

// O caminho ao vivo inteiro: duas pessoas logadas, cada uma com a sua conexão
// SignalR de verdade, e as mudanças feitas pelas rotas normais.
public class RealtimeTests
{
    private static readonly TimeSpan Patience = TimeSpan.FromSeconds(5);

    // uma pessoa: o "navegador" dela, a conexão e o que chegou por ela
    private sealed class Person : IAsyncDisposable
    {
        public required int Id { get; init; }
        public required HttpClient Browser { get; init; }
        public required HubConnection Hub { get; init; }
        public Channel<BoardEvent> Board { get; } = Channel.CreateUnbounded<BoardEvent>();
        public Channel<BoardPresence> Presence { get; } = Channel.CreateUnbounded<BoardPresence>();
        public Channel<int> Removed { get; } = Channel.CreateUnbounded<int>();
        public Channel<bool> Projects { get; } = Channel.CreateUnbounded<bool>();
        public Channel<ActivityResponse> Activities { get; } = Channel.CreateUnbounded<ActivityResponse>();
        public TaskCompletionSource Closed { get; } = new();

        public ValueTask DisposeAsync() => Hub.DisposeAsync();
    }

    private static async Task<T> NextAsync<T>(Channel<T> channel)
    {
        using var limit = new CancellationTokenSource(Patience);
        return await channel.Reader.ReadAsync(limit.Token);
    }

    private static async Task<Person> LoginAsync(KanbularApiFactory factory, string name)
    {
        var browser = factory.CreateBrowser();
        var register = await browser.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest(name, $"{name}@kanbular.dev", "senha123!", CaptchaToken: "token"));
        var user = (await register.Content.ReadFromJsonAsync<UserResponse>())!;
        var cookie = register.Headers.GetValues("Set-Cookie").First(c => c.StartsWith("kanbular_session=")).Split(';')[0];

        var hub = new HubConnectionBuilder()
            .WithUrl("https://localhost/api/hub", options =>
            {
                // o servidor de teste não abre porta de rede: a conexão passa por ele
                options.HttpMessageHandlerFactory = _ => factory.Server.CreateHandler();
                options.Transports = HttpTransportType.LongPolling;
                options.Headers["Cookie"] = cookie;
            })
            .Build();

        var person = new Person { Id = user.Id, Browser = browser, Hub = hub };
        hub.On<BoardEvent>("BoardChanged", e => person.Board.Writer.TryWrite(e));
        hub.On<BoardPresence>("PresenceChanged", e => person.Presence.Writer.TryWrite(e));
        hub.On<int>("ProjectRemoved", e => person.Removed.Writer.TryWrite(e));
        hub.On("ProjectsChanged", () => person.Projects.Writer.TryWrite(true));
        hub.On<ActivityResponse>("ActivityAdded", e => person.Activities.Writer.TryWrite(e));
        hub.Closed += _ =>
        {
            person.Closed.TrySetResult();
            return Task.CompletedTask;
        };
        await hub.StartAsync();
        return person;
    }

    // Ana cria o projeto e convida a Bia, que aceita: tudo pelas rotas
    private static async Task<int> ShareProjectAsync(Person ana, Person bia)
    {
        var code = (await bia.Browser.GetFromJsonAsync<CollabCodeResponse>("/api/collaborators/code"))!.Code;
        await ana.Browser.PostAsJsonAsync("/api/collaborators/requests", new SendCollabRequest(code));
        var request = (await bia.Browser.GetFromJsonAsync<CollabOverviewResponse>("/api/collaborators"))!.Received[0];
        await bia.Browser.PostAsync($"/api/collaborators/requests/{request.RequestId}/accept", null);

        var created = await ana.Browser.PostAsJsonAsync("/api/projects", new CreateProjectRequest("Site", "blue", "solid"));
        var project = (await created.Content.ReadFromJsonAsync<ProjectResponse>())!;

        var sent = await ana.Browser.PostAsJsonAsync($"/api/projects/{project.Id}/invites", new SendProjectInviteRequest(bia.Id));
        sent.EnsureSuccessStatusCode();
        var invite = (await bia.Browser.GetFromJsonAsync<List<ProjectInviteResponse>>("/api/invites"))!.Single();
        (await bia.Browser.PostAsync($"/api/invites/{invite.Id}/accept", null)).EnsureSuccessStatusCode();
        return project.Id;
    }

    [Fact]
    public async Task What_one_does_reaches_the_other_live()
    {
        using var factory = new KanbularApiFactory();
        await using var ana = await LoginAsync(factory, "Ana");
        await using var bia = await LoginAsync(factory, "Bia");
        var projectId = await ShareProjectAsync(ana, bia);
        await ana.Hub.InvokeAsync<BoardJoined>("JoinBoard", projectId);
        var joined = await bia.Hub.InvokeAsync<BoardJoined>("JoinBoard", projectId);
        Assert.Equal([ana.Id, bia.Id], joined.People.Select(p => p.UserId));

        var response = await ana.Browser.PostAsJsonAsync("/api/tasks", new CreateTaskRequest(projectId, "Ao vivo", "", "low"));
        var mine = (await response.Content.ReadFromJsonAsync<BoardEvent>())!;
        var theirs = await NextAsync(bia.Board);

        Assert.Equal(joined.Version + 1, theirs.Version);
        Assert.Equal(mine.Version, theirs.Version);
        Assert.Equal("Ao vivo", Assert.Single(theirs.Tasks).Title);
        Assert.Equal(("created", "Ana"), await NextAsync(bia.Activities) is var a ? (a.Type, a.Actor.Name) : default);

        await bia.Browser.PutAsJsonAsync($"/api/tasks/{mine.Tasks[0].Id}/move", new MoveTaskRequest("done"));
        await NextAsync(ana.Board); // a criação, que a própria Ana também recebe
        Assert.Equal("done", Assert.Single((await NextAsync(ana.Board)).Moves).Status);
    }

    [Fact]
    public async Task The_avatar_is_the_same_for_everyone_and_changes_live()
    {
        using var factory = new KanbularApiFactory();
        await using var ana = await LoginAsync(factory, "Ana");
        await using var bia = await LoginAsync(factory, "Bia");
        await ShareProjectAsync(ana, bia);

        async Task<AvatarResponse> AnaSeenByBiaAsync()
        {
            var projects = await bia.Browser.GetFromJsonAsync<List<ProjectResponse>>("/api/projects");
            var inProject = projects!.Single(p => !p.IsMain).People.Single(p => p.UserId == ana.Id).Avatar;
            var collaborators = (await bia.Browser.GetFromJsonAsync<CollabOverviewResponse>("/api/collaborators"))!.Collaborators;
            Assert.Equal(inProject, Assert.Single(collaborators).Avatar);
            return inProject;
        }

        Assert.Equal(new AvatarResponse("A", "purple", null), await AnaSeenByBiaAsync());

        byte[] png = [0x89, 0x50, 0x4E, 0x47, 1, 2, 3];
        var photo = $"data:image/png;base64,{Convert.ToBase64String(png)}";
        while (bia.Projects.Reader.TryRead(out _)) { } // os avisos do convite já passaram
        var saved = await ana.Browser.PutAsJsonAsync("/api/auth/me",
            new UpdateProfileRequest("Ana Souza", AvatarColor: "teal", Photo: photo));
        Assert.Equal(photo, (await saved.Content.ReadFromJsonAsync<UserResponse>())!.Photo);

        await NextAsync(bia.Projects);
        var avatar = await AnaSeenByBiaAsync();
        Assert.Equal(("AS", "teal"), (avatar.Initials, avatar.Color));
        Assert.Equal(png, await bia.Browser.GetByteArrayAsync(avatar.Photo));
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateBrowser().GetAsync(avatar.Photo)).StatusCode);

        // sem o campo, a foto fica; com "", sai
        await ana.Browser.PutAsJsonAsync("/api/auth/me", new UpdateProfileRequest("Ana Souza"));
        Assert.Equal(avatar, await AnaSeenByBiaAsync());
        await ana.Browser.PutAsJsonAsync("/api/auth/me", new UpdateProfileRequest("Ana Souza", Photo: ""));
        Assert.Null((await AnaSeenByBiaAsync()).Photo);
        Assert.Equal(HttpStatusCode.NotFound, (await bia.Browser.GetAsync(avatar.Photo)).StatusCode);
    }

    [Fact]
    public async Task Others_see_who_is_dragging_and_it_clears_when_the_tab_closes()
    {
        using var factory = new KanbularApiFactory();
        await using var ana = await LoginAsync(factory, "Ana");
        var bia = await LoginAsync(factory, "Bia");
        var projectId = await ShareProjectAsync(ana, bia);
        await ana.Hub.InvokeAsync<BoardJoined>("JoinBoard", projectId);
        await bia.Hub.InvokeAsync<BoardJoined>("JoinBoard", projectId);

        await bia.Hub.InvokeAsync("SetActivity", 12, "drag");
        BoardPresence seen;
        do seen = await NextAsync(ana.Presence);
        while (seen.People.All(p => p.Kind is null));
        Assert.Equal(new PresentPerson(bia.Id, 12, "drag"), seen.People.Single(p => p.UserId == bia.Id));

        await bia.DisposeAsync();
        do seen = await NextAsync(ana.Presence);
        while (seen.People.Count > 1);
        Assert.Equal(ana.Id, Assert.Single(seen.People).UserId);
    }

    [Fact]
    public async Task A_stranger_cannot_join_the_board()
    {
        using var factory = new KanbularApiFactory();
        await using var ana = await LoginAsync(factory, "Ana");
        await using var bia = await LoginAsync(factory, "Bia");
        await using var davi = await LoginAsync(factory, "Davi");
        var projectId = await ShareProjectAsync(ana, bia);

        await Assert.ThrowsAsync<HubException>(() => davi.Hub.InvokeAsync<BoardJoined>("JoinBoard", projectId));
    }

    [Fact]
    public async Task Whoever_is_removed_stops_receiving_right_away()
    {
        using var factory = new KanbularApiFactory();
        await using var ana = await LoginAsync(factory, "Ana");
        await using var bia = await LoginAsync(factory, "Bia");
        var projectId = await ShareProjectAsync(ana, bia);
        await ana.Hub.InvokeAsync<BoardJoined>("JoinBoard", projectId);
        await bia.Hub.InvokeAsync<BoardJoined>("JoinBoard", projectId);

        (await ana.Browser.DeleteAsync($"/api/projects/{projectId}/members/{bia.Id}")).EnsureSuccessStatusCode();
        Assert.Equal(projectId, await NextAsync(bia.Removed));

        await ana.Browser.PostAsJsonAsync("/api/tasks", new CreateTaskRequest(projectId, "Segredo", "", "low"));
        await NextAsync(ana.Board); // a Ana recebeu, então já foi enviado
        await Task.Delay(200);
        Assert.False(bia.Board.Reader.TryRead(out _));
        await Assert.ThrowsAsync<HubException>(() => bia.Hub.InvokeAsync<BoardJoined>("JoinBoard", projectId));
    }

    // um script avisando sem parar inundaria a tela de todo mundo no quadro
    [Fact]
    public async Task Too_many_calls_through_the_live_connection_are_refused()
    {
        using var factory = new KanbularApiFactory();
        await using var ana = await LoginAsync(factory, "ana");
        var calls = Enumerable.Range(0, HubLimits.PerMinute + 5).Select(async _ =>
        {
            try { await ana.Hub.InvokeAsync("LeaveBoard"); return true; }
            catch (HubException) { return false; }
        });

        Assert.Equal(HubLimits.PerMinute, (await Task.WhenAll(calls)).Count(ok => ok));
        Assert.Equal(HubConnectionState.Connected, ana.Hub.State);
    }

    [Fact]
    public void Each_person_has_a_limit_of_open_tabs()
    {
        var tracker = new PresenceTracker();
        bool Open(int tab, int user) => tracker.Connect($"{user}-{tab}", user, null, () => { });

        Assert.All(Enumerable.Range(0, PresenceTracker.MaxConnectionsPerPerson), tab => Assert.True(Open(tab, 1)));
        Assert.False(Open(99, 1));
        Assert.True(Open(0, 2));
        tracker.Disconnect("1-0");
        Assert.True(Open(99, 1));
    }

    [Fact]
    public async Task Logging_out_drops_the_live_connection()
    {
        using var factory = new KanbularApiFactory();
        await using var ana = await LoginAsync(factory, "Ana");

        await ana.Browser.PostAsync("/api/auth/logout", null);

        await ana.Closed.Task.WaitAsync(Patience);
    }
}
