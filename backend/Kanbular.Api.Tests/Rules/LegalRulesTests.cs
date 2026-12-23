using System.Text.RegularExpressions;
using Kanbular.Api.Rules;

namespace Kanbular.Api.Tests.Rules;

public class LegalRulesTests
{
    // Versões diferentes: o aviso de Termos novos apareceria com a data errada, ou nem apareceria
    [Fact]
    public void The_site_shows_the_same_version_of_the_terms()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        const string file = "frontend/src/app/shared/config/legal.config.ts";
        while (folder is not null && !File.Exists(Path.Combine(folder.FullName, file))) folder = folder.Parent;
        Assert.NotNull(folder);

        var text = File.ReadAllText(Path.Combine(folder.FullName, file));
        Assert.Equal(LegalRules.TermsVersion, Regex.Match(text, "VERSION = '(.+?)'").Groups[1].Value);
    }
}
