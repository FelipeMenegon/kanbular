using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Rules;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Tests.Services;

public class AuthServiceTests
{
    private static AuthService CreateService(TestDatabase database) =>
        database.Auth();

    [Fact]
    public async Task The_database_keeps_a_hash_never_the_password()
    {
        using var database = new TestDatabase();

        var user = await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha123!"));

        using var db = database.CreateContext();
        var saved = await db.Users.SingleAsync(u => u.Id == user.Id);
        Assert.NotEqual("senha123!", saved.PasswordHash);
        Assert.NotEmpty(saved.PasswordHash);
    }

    [Fact]
    public async Task The_same_email_cannot_register_twice_even_with_other_casing()
    {
        using var database = new TestDatabase();
        await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha123!"));

        await Assert.ThrowsAsync<ConflictException>(() =>
            CreateService(database).RegisterAsync(new RegisterRequest("Outra Ana", "  ANA@Kanbular.dev ", "senha234!")));
    }

    [Fact]
    public async Task The_right_password_logs_in()
    {
        using var database = new TestDatabase();
        await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha123!"));

        var user = await CreateService(database).LoginAsync(new LoginRequest("Ana@Kanbular.dev", "senha123!"));

        Assert.Equal("Ana", user.Name);
    }

    [Theory]
    [InlineData("ana@kanbular.dev", "senhaErrada1!")]
    [InlineData("ninguem@kanbular.dev", "senha123!")]
    public async Task Wrong_email_or_password_gets_the_same_message(string email, string password)
    {
        using var database = new TestDatabase();
        await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha123!"));

        var error = await Assert.ThrowsAsync<UnauthorizedException>(() =>
            CreateService(database).LoginAsync(new LoginRequest(email, password)));

        Assert.Equal("E-mail ou senha incorretos", error.Message);
    }

    [Fact]
    public async Task The_profile_keeps_fields_that_were_not_sent()
    {
        using var database = new TestDatabase();
        var user = await CreateService(database).RegisterAsync(new RegisterRequest("Ana Souza", "ana@kanbular.dev", "senha123!"));
        await CreateService(database).UpdateProfileAsync(user.Id, new UpdateProfileRequest("Ana Souza", "Aninha", "ela/dela", "Dev"));

        var updated = await CreateService(database).UpdateProfileAsync(user.Id, new UpdateProfileRequest(" Ana Clara Souza "));

        Assert.Equal("Ana Clara Souza", updated.Name);
        Assert.Equal("Aninha", updated.DisplayName);
        Assert.Equal("ela/dela", updated.Pronouns);
        Assert.Equal("Dev", updated.JobTitle);
    }

    [Fact]
    public async Task Changing_the_password_needs_the_current_one()
    {
        using var database = new TestDatabase();
        var user = await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha123!"));

        var error = await Assert.ThrowsAsync<BadRequestException>(() =>
            CreateService(database).ChangePasswordAsync(user.Id, new ChangePasswordRequest("errada1!", "nova123!")));
        Assert.Equal("Senha atual incorreta", error.Message);

        await CreateService(database).ChangePasswordAsync(user.Id, new ChangePasswordRequest("senha123!", "nova123!"));
        await CreateService(database).LoginAsync(new LoginRequest("ana@kanbular.dev", "nova123!"));
    }

    [Fact]
    public async Task A_google_account_can_create_its_first_password()
    {
        using var database = new TestDatabase();
        var user = (await CreateService(database).FindOrCreateGoogleUserAsync("ana@gmail.com", "Ana")).User;
        Assert.False(user.HasPassword);

        var updated = await CreateService(database).ChangePasswordAsync(user.Id, new ChangePasswordRequest(null, "nova123!"));

        Assert.True(updated.HasPassword);
        await CreateService(database).LoginAsync(new LoginRequest("ana@gmail.com", "nova123!"));
    }

    [Fact]
    public async Task The_new_email_cannot_belong_to_another_account()
    {
        using var database = new TestDatabase();
        var ana = await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha123!"));
        await CreateService(database).RegisterAsync(new RegisterRequest("Bia", "bia@kanbular.dev", "senha123!"));

        await Assert.ThrowsAsync<ConflictException>(() =>
            CreateService(database).ChangeEmailAsync(ana.Id, new ChangeEmailRequest("BIA@kanbular.dev", "senha123!")));

        var updated = await CreateService(database).ChangeEmailAsync(ana.Id, new ChangeEmailRequest(" Ana.Souza@kanbular.dev", "senha123!"));
        Assert.Equal("ana.souza@kanbular.dev", updated.Email);
    }

    [Fact]
    public async Task Changing_the_email_needs_the_password()
    {
        using var database = new TestDatabase();
        var user = await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha123!"));

        await Assert.ThrowsAsync<BadRequestException>(() =>
            CreateService(database).ChangeEmailAsync(user.Id, new ChangeEmailRequest("nova@kanbular.dev", "errada1!")));
    }

    [Fact]
    public async Task A_google_account_has_no_password_to_log_in_with()
    {
        using var database = new TestDatabase();
        await CreateService(database).FindOrCreateGoogleUserAsync("ana@gmail.com", "Ana");

        await Assert.ThrowsAsync<UnauthorizedException>(() =>
            CreateService(database).LoginAsync(new LoginRequest("ana@gmail.com", "qualquer1!")));
    }

    // alguém se cadastra com o e-mail da vítima e espera ela entrar pelo Google
    [Fact]
    public async Task Whoever_registered_with_someone_elses_email_loses_access_when_the_owner_arrives()
    {
        using var database = new TestDatabase();
        var account = await CreateService(database).RegisterAsync(new RegisterRequest("Invasor", "ana@gmail.com", "senha123!"));
        using (var db = database.CreateContext())
        {
            db.Sessions.Add(new UserSession { UserId = account.Id });
            await db.SaveChangesAsync();
        }

        var login = await CreateService(database).FindOrCreateGoogleUserAsync("ana@gmail.com", "Ana");

        Assert.Equal((account.Id, true, false), (login.User.Id, login.PasswordRemoved, login.User.HasPassword));
        await Assert.ThrowsAsync<UnauthorizedException>(() =>
            CreateService(database).LoginAsync(new LoginRequest("ana@gmail.com", "senha123!")));
        using var check = database.CreateContext();
        Assert.False(await check.Sessions.AnyAsync());
    }

    [Fact]
    public async Task A_password_created_after_the_email_was_proven_stays()
    {
        using var database = new TestDatabase();
        var user = (await CreateService(database).FindOrCreateGoogleUserAsync("ana@gmail.com", "Ana")).User;
        await CreateService(database).ChangePasswordAsync(user.Id, new ChangePasswordRequest(null, "nova123!"));

        var login = await CreateService(database).FindOrCreateGoogleUserAsync("ana@gmail.com", "Ana");

        Assert.False(login.PasswordRemoved);
        await CreateService(database).LoginAsync(new LoginRequest("ana@gmail.com", "nova123!"));
    }

    // o mesmo golpe, trocando o e-mail de uma conta que já era provada
    [Fact]
    public async Task Changing_to_someone_elses_email_does_not_keep_the_proof()
    {
        using var database = new TestDatabase();
        var user = (await CreateService(database).FindOrCreateGoogleUserAsync("invasor@gmail.com", "Invasor")).User;
        await CreateService(database).ChangePasswordAsync(user.Id, new ChangePasswordRequest(null, "nova123!"));
        await CreateService(database).ChangeEmailAsync(user.Id, new ChangeEmailRequest("ana@gmail.com", "nova123!"));

        Assert.True((await CreateService(database).FindOrCreateGoogleUserAsync("ana@gmail.com", "Ana")).PasswordRemoved);
    }

    [Fact]
    public async Task Creating_an_account_records_which_terms_were_accepted()
    {
        using var database = new TestDatabase();
        var withPassword = await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha123!"));
        var withGoogle = (await CreateService(database).FindOrCreateGoogleUserAsync("bia@gmail.com", "Bia")).User;

        using var db = database.CreateContext();
        foreach (var id in new[] { withPassword.Id, withGoogle.Id })
        {
            var saved = await db.Users.SingleAsync(u => u.Id == id);
            Assert.Equal(LegalRules.TermsVersion, saved.TermsVersion);
            Assert.NotNull(saved.TermsAcceptedAt);
        }
    }

    [Fact]
    public async Task Deleting_the_account_removes_everything_it_owns()
    {
        using var database = new TestDatabase();
        var ana = await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha123!"));
        var bia = await database.AddUserAsync("bia@kanbular.dev");

        using (var db = database.CreateContext())
        {
            var project = new Project { OwnerId = ana.Id, Name = "Pessoal" };
            db.Projects.Add(project);
            db.Sessions.Add(new UserSession { UserId = ana.Id });
            db.Collaborations.Add(new Collaboration { RequesterId = bia, AddresseeId = ana.Id });
            await db.SaveChangesAsync();
            db.Tasks.Add(new TaskItem { ProjectId = project.Id, Title = "Tarefa" });
            await db.SaveChangesAsync();
        }

        await CreateService(database).DeleteAccountAsync(ana.Id, new DeleteAccountRequest(Password: "senha123!"));

        using var check = database.CreateContext();
        Assert.False(await check.Users.AnyAsync(u => u.Id == ana.Id));
        Assert.Empty(await check.Projects.ToListAsync());
        Assert.Empty(await check.Tasks.ToListAsync());
        Assert.Empty(await check.Sessions.ToListAsync());
        Assert.Empty(await check.Collaborations.ToListAsync());
        // a outra pessoa continua lá
        Assert.True(await check.Users.AnyAsync(u => u.Id == bia));
    }

    [Fact]
    public async Task Deleting_the_account_passes_shared_projects_on_and_keeps_what_was_left_in_the_others()
    {
        using var database = new TestDatabase();
        var ana = (await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha123!"))).Id;
        var bia = await database.AddUserAsync("bia@kanbular.dev");
        var caio = await database.AddUserAsync("caio@kanbular.dev");

        // o projeto da Ana com a Bia (membro) e o Caio (admin), e um da Bia com a Ana
        var shared = await database.Projects().CreateAsync(ana, new("Da Ana", "teal", "solid"));
        await database.AddMemberAsync(shared.Id, bia);
        await database.AddMemberAsync(shared.Id, caio, admin: true);
        var other = await database.Projects().CreateAsync(bia, new("Da Bia", "teal", "solid"));
        await database.AddMemberAsync(other.Id, ana);
        var task = (await database.Tasks().CreateAsync(bia, new(other.Id, "Tarefa", "", "low", ana))).Tasks[0];
        await database.Comments().AddAsync(ana, task.Id, "Feito");
        using (var db = database.CreateContext())
        {
            db.Attachments.Add(new TaskAttachment { OwnerId = ana, TaskId = task.Id, FileName = "a.txt", ContentType = "text/plain" });
            await db.SaveChangesAsync();
        }

        await CreateService(database).DeleteAccountAsync(ana, new DeleteAccountRequest(Password: "senha123!"));

        Assert.Equal("owner", (await database.Projects().GetAllAsync(caio)).Single(p => p.Id == shared.Id).Role);
        Assert.Equal("member", (await database.Projects().GetAllAsync(bia)).Single(p => p.Id == shared.Id).Role);
        Assert.Single(await database.Attachments().GetForTaskAsync(bia, task.Id));
        Assert.Null((await database.Tasks().GetAllAsync(bia, other.Id)).Single().AssigneeId);
        var comment = Assert.Single(await database.Comments().ListAsync(bia, task.Id));
        Assert.Equal((null, "Conta excluída"), (comment.Author.UserId, comment.Author.Name));
    }

    [Fact]
    public async Task Deleting_the_account_needs_the_password()
    {
        using var database = new TestDatabase();
        var user = await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha123!"));

        await Assert.ThrowsAsync<BadRequestException>(() =>
            CreateService(database).DeleteAccountAsync(user.Id, new DeleteAccountRequest(Password: "errada1!")));

        using var db = database.CreateContext();
        Assert.True(await db.Users.AnyAsync(u => u.Id == user.Id));
    }

    [Fact]
    public async Task A_google_account_confirms_the_deletion_with_its_email()
    {
        using var database = new TestDatabase();
        var user = (await CreateService(database).FindOrCreateGoogleUserAsync("ana@gmail.com", "Ana")).User;

        await Assert.ThrowsAsync<BadRequestException>(() =>
            CreateService(database).DeleteAccountAsync(user.Id, new DeleteAccountRequest(Email: "outra@gmail.com")));

        await CreateService(database).DeleteAccountAsync(user.Id, new DeleteAccountRequest(Email: " Ana@Gmail.com "));

        using var db = database.CreateContext();
        Assert.False(await db.Users.AnyAsync(u => u.Id == user.Id));
    }
}
