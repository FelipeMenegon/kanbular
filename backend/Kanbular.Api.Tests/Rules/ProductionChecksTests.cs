using Kanbular.Api.Auth;
using Microsoft.Extensions.Configuration;

namespace Kanbular.Api.Tests.Rules;

public class ProductionChecksTests
{
    [Theory]
    [InlineData("0x4AAAAAAAchave-de-verdade", "https://kanbular.com", 0)]
    [InlineData("1x0000000000000000000000000000000AA", "https://kanbular.com", 1)]
    [InlineData("", "http://kanbular.com", 2)]
    [InlineData(null, null, 2)]
    public void Production_only_starts_with_everything_configured(string? captcha, string? site, int problems)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Captcha:SecretKey"] = captcha, ["FrontendUrl"] = site })
            .Build();

        Assert.Equal(problems, ProductionChecks.Problems(config).Count);
    }
}
