using Kanbular.Api.Auth;
using Kanbular.Api.Dtos;
using Kanbular.Api.Errors;
using Kanbular.Api.Tests.Helpers;
using Microsoft.AspNetCore.DataProtection;

namespace Kanbular.Api.Tests.Rules;

public class KnownDevicesTests
{
    private readonly KnownDevices _devices = new(new EphemeralDataProtectionProvider());

    [Fact]
    public void The_cookie_remembers_every_account_and_ignores_a_made_up_one()
    {
        var cookie = _devices.Remember(_devices.Remember(null, 1), 2);

        Assert.Equal([2, 1], _devices.Read(cookie)!.UserIds);
        Assert.Equal(_devices.Read(cookie)!.Id, _devices.Read(_devices.Remember(cookie, 1))!.Id);
        Assert.Null(_devices.Read("""{"Id":"1","UserIds":[1]}"""));
        Assert.Null(_devices.Read(null));
    }

    // um estranho erra a senha da Ana até travar: quem trava é ele, não ela
    [Fact]
    public async Task A_stranger_getting_the_password_wrong_does_not_lock_the_owner_out()
    {
        using var database = new TestDatabase();
        var auth = database.Auth();
        var ana = await auth.RegisterAsync(new("Ana", "ana@kanbular.dev", "senha123!", CaptchaToken: "token"));
        var home = _devices.Read(_devices.Remember(null, ana.Id));

        for (var i = 0; i < LoginAttempts.MaxFailures; i++)
            await Assert.ThrowsAsync<UnauthorizedException>(() => LoginAsync("errada123!"));
        await Assert.ThrowsAsync<TooManyRequestsException>(() => LoginAsync("senha123!"));
        // conhecer outra conta não ajuda em nada nesta
        await Assert.ThrowsAsync<TooManyRequestsException>(() =>
            LoginAsync("senha123!", _devices.Read(_devices.Remember(null, ana.Id + 1))));

        Assert.Equal(ana.Id, (await LoginAsync("senha123!", home)).Id);
        await auth.ChangePasswordAsync(ana.Id, new("senha123!", "outraSenha1!"));

        // o navegador conhecido também tem limite
        for (var i = 0; i < LoginAttempts.MaxFailures; i++)
            await Assert.ThrowsAsync<UnauthorizedException>(() => LoginAsync("errada123!", home));
        await Assert.ThrowsAsync<TooManyRequestsException>(() => LoginAsync("outraSenha1!", home));

        Task<UserResponse> LoginAsync(string password, KnownDevices.Device? device = null) =>
            auth.LoginAsync(new("ana@kanbular.dev", password, CaptchaToken: "token"), device);
    }
}
