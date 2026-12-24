using Kanbular.Api.Auth;
using Kanbular.Api.Errors;

namespace Kanbular.Api.Tests.Rules;

public class EmailCodesTests
{
    private const string Ana = "ana@kanbular.dev";

    private class Clock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = DateTimeOffset.UnixEpoch;
        public override DateTimeOffset GetUtcNow() => Now;
    }

    private readonly Clock _clock = new();
    private readonly EmailCodes _codes;

    public EmailCodesTests()
    {
        _codes = new EmailCodes(_clock);
    }

    // espera o bastante pra poder pedir de novo
    private string NewCode(int userId = 1, string email = Ana)
    {
        _clock.Now += EmailCodes.Cooldown;
        return _codes.Create(userId, email).Code!;
    }

    private static string Wrong(string code) => code == "000000" ? "000001" : "000000";

    [Fact]
    public void The_code_works_once_even_pasted_with_spaces()
    {
        var code = NewCode();
        Assert.Matches("^[0-9]{6}$", code);

        _codes.Use(1, Ana, $" {code[..3]} {code[3..]} ");
        Assert.Throws<BadRequestException>(() => _codes.Use(1, Ana, code));
    }

    [Fact]
    public void The_code_belongs_to_one_account_and_one_email()
    {
        var code = NewCode();

        Assert.Throws<BadRequestException>(() => _codes.Use(2, Ana, code));
        Assert.Throws<BadRequestException>(() => _codes.Use(1, "outro@kanbular.dev", code));
        _codes.Use(1, Ana, code);
    }

    [Fact]
    public void The_code_expires()
    {
        var code = NewCode();
        _clock.Now += EmailCodes.Lifetime + TimeSpan.FromSeconds(1);

        Assert.Throws<BadRequestException>(() => _codes.Use(1, Ana, code));
    }

    [Fact]
    public void After_too_many_guesses_not_even_the_right_code_works()
    {
        var code = NewCode();
        for (var i = 0; i < EmailCodes.MaxFailures; i++)
            Assert.Throws<BadRequestException>(() => _codes.Use(1, Ana, Wrong(code)));

        Assert.Throws<BadRequestException>(() => _codes.Use(1, Ana, code));
        _codes.Use(1, Ana, NewCode());
    }

    [Fact]
    public void Asking_again_right_away_does_not_send_another()
    {
        var code = NewCode();
        _clock.Now += TimeSpan.FromSeconds(20);

        var (again, wait) = _codes.Create(1, Ana);
        Assert.Null(again);
        Assert.Equal(TimeSpan.FromSeconds(40), wait);
        _codes.Use(1, Ana, code); // o primeiro continua valendo
    }

    [Fact]
    public void Neither_an_account_nor_an_address_receives_too_many_in_an_hour()
    {
        // a mesma conta, trocando de e-mail pra incomodar várias pessoas
        for (var i = 0; i < EmailCodes.MaxPerHour; i++) NewCode(1, $"pessoa{i}@kanbular.dev");
        Assert.Throws<TooManyRequestsException>(() => NewCode(1, "mais-uma@kanbular.dev"));

        // o mesmo endereço, em contas diferentes
        for (var i = 0; i < EmailCodes.MaxPerHour; i++) NewCode(10 + i, Ana);
        Assert.Throws<TooManyRequestsException>(() => NewCode(99, Ana));

        _clock.Now += TimeSpan.FromHours(1);
        NewCode(99, Ana);
    }

    [Fact]
    public void An_email_that_was_not_sent_does_not_count()
    {
        for (var i = 0; i < EmailCodes.MaxPerHour + 2; i++)
            _codes.Cancel(1, Ana, _codes.Create(1, Ana).Code!);

        Assert.NotNull(_codes.Create(1, Ana).Code);
    }
}
