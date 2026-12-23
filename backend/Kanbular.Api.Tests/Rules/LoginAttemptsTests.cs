using Kanbular.Api.Auth;
using Kanbular.Api.Errors;

namespace Kanbular.Api.Tests.Rules;

public class LoginAttemptsTests
{
    private class Clock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = DateTimeOffset.UnixEpoch;
        public override DateTimeOffset GetUtcNow() => Now;
    }

    private static void Fail(LoginAttempts attempts, string email, int times)
    {
        for (var i = 0; i < times; i++) attempts.Start(email);
    }

    [Fact]
    public void After_too_many_wrong_passwords_the_account_waits()
    {
        var clock = new Clock();
        var attempts = new LoginAttempts(clock);
        Fail(attempts, "ana@kanbular.dev", LoginAttempts.MaxFailures);

        Assert.Throws<TooManyRequestsException>(() => attempts.Start("ana@kanbular.dev"));
        attempts.Start("bia@kanbular.dev"); // só aquela conta espera

        clock.Now += LoginAttempts.Window + TimeSpan.FromSeconds(1);
        attempts.Start("ana@kanbular.dev");
    }

    [Fact]
    public void The_right_password_clears_the_count()
    {
        var attempts = new LoginAttempts(new Clock());
        Fail(attempts, "ana@kanbular.dev", LoginAttempts.MaxFailures);
        attempts.Succeeded("ana@kanbular.dev");

        Fail(attempts, "ana@kanbular.dev", LoginAttempts.MaxFailures);
    }
}
