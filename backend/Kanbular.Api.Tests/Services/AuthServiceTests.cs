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
    public async Task A_google_account_has_no_password_to_log_in_with()
    {
        using var database = new TestDatabase();
        await CreateService(database).FindOrCreateGoogleUserAsync("ana@gmail.com", "Ana");

        await Assert.ThrowsAsync<UnauthorizedException>(() =>
            CreateService(database).LoginAsync(new LoginRequest("ana@gmail.com", "qualquer1!")));
    }
}
