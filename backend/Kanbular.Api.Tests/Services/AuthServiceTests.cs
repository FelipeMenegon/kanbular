using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kanbular.Api.Tests.Services;

public class AuthServiceTests
{
    private static AuthService CreateService(TestDatabase database) =>
        new(database.CreateContext(), new PasswordHasher<User>(), NullLogger<AuthService>.Instance);

    [Fact]
    public async Task The_database_keeps_a_hash_never_the_password()
    {
        using var database = new TestDatabase();

        var user = await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha1!"));

        using var db = database.CreateContext();
        var saved = await db.Users.SingleAsync(u => u.Id == user.Id);
        Assert.NotEqual("senha1!", saved.PasswordHash);
        Assert.NotEmpty(saved.PasswordHash);
    }

    [Fact]
    public async Task The_same_email_cannot_register_twice_even_with_other_casing()
    {
        using var database = new TestDatabase();
        await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha1!"));

        await Assert.ThrowsAsync<ConflictException>(() =>
            CreateService(database).RegisterAsync(new RegisterRequest("Outra Ana", "  ANA@Kanbular.dev ", "senha2!")));
    }

    [Fact]
    public async Task The_right_password_logs_in()
    {
        using var database = new TestDatabase();
        await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha1!"));

        var user = await CreateService(database).LoginAsync(new LoginRequest("Ana@Kanbular.dev", "senha1!"));

        Assert.Equal("Ana", user.Name);
    }

    [Theory]
    [InlineData("ana@kanbular.dev", "senhaErrada1!")]
    [InlineData("ninguem@kanbular.dev", "senha1!")]
    public async Task Wrong_email_or_password_gets_the_same_message(string email, string password)
    {
        using var database = new TestDatabase();
        await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha1!"));

        var error = await Assert.ThrowsAsync<UnauthorizedException>(() =>
            CreateService(database).LoginAsync(new LoginRequest(email, password)));

        Assert.Equal("E-mail ou senha incorretos", error.Message);
    }

    [Fact]
    public async Task The_profile_keeps_fields_that_were_not_sent()
    {
        using var database = new TestDatabase();
        var user = await CreateService(database).RegisterAsync(new RegisterRequest("Ana Souza", "ana@kanbular.dev", "senha1!"));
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
        var user = await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha1!"));

        var error = await Assert.ThrowsAsync<BadRequestException>(() =>
            CreateService(database).ChangePasswordAsync(user.Id, new ChangePasswordRequest("errada1!", "nova123!")));
        Assert.Equal("Senha atual incorreta", error.Message);

        await CreateService(database).ChangePasswordAsync(user.Id, new ChangePasswordRequest("senha1!", "nova123!"));
        await CreateService(database).LoginAsync(new LoginRequest("ana@kanbular.dev", "nova123!"));
    }

    [Fact]
    public async Task A_google_account_can_create_its_first_password()
    {
        using var database = new TestDatabase();
        var user = await CreateService(database).FindOrCreateGoogleUserAsync("ana@gmail.com", "Ana");
        Assert.False(user.HasPassword);

        var updated = await CreateService(database).ChangePasswordAsync(user.Id, new ChangePasswordRequest(null, "nova123!"));

        Assert.True(updated.HasPassword);
        await CreateService(database).LoginAsync(new LoginRequest("ana@gmail.com", "nova123!"));
    }

    [Fact]
    public async Task The_new_email_cannot_belong_to_another_account()
    {
        using var database = new TestDatabase();
        var ana = await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha1!"));
        await CreateService(database).RegisterAsync(new RegisterRequest("Bia", "bia@kanbular.dev", "senha1!"));

        await Assert.ThrowsAsync<ConflictException>(() =>
            CreateService(database).ChangeEmailAsync(ana.Id, new ChangeEmailRequest("BIA@kanbular.dev", "senha1!")));

        var updated = await CreateService(database).ChangeEmailAsync(ana.Id, new ChangeEmailRequest(" Ana.Souza@kanbular.dev", "senha1!"));
        Assert.Equal("ana.souza@kanbular.dev", updated.Email);
    }

    [Fact]
    public async Task Changing_the_email_needs_the_password()
    {
        using var database = new TestDatabase();
        var user = await CreateService(database).RegisterAsync(new RegisterRequest("Ana", "ana@kanbular.dev", "senha1!"));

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
}
