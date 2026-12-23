using Kanbular.Api.Auth;
using Microsoft.Extensions.Configuration;

namespace Kanbular.Api.Tests.Rules;

public class ProductionChecksTests
{
    [Theory]
    [InlineData("0x4AAAAAAAchave-de-verdade", "https://kanbular.com", "Host=db", "/chaves", 0)]
    [InlineData("1x0000000000000000000000000000000AA", "https://kanbular.com", "Host=db", "/chaves", 1)]
    [InlineData("", "http://kanbular.com", "Host=db", "/chaves", 2)]
    [InlineData("0x4AAAAAAAchave-de-verdade", "https://kanbular.com", "", " ", 2)]
    [InlineData(null, null, null, null, 4)]
    public void Production_only_starts_with_everything_configured(
        string? captcha, string? site, string? database, string? keys, int problems)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Captcha:SecretKey"] = captcha,
                ["FrontendUrl"] = site,
                ["ConnectionStrings:Default"] = database,
                ["DataProtection:KeysPath"] = keys,
            })
            .Build();

        Assert.Equal(problems, ProductionChecks.Problems(config).Count);
    }
}
