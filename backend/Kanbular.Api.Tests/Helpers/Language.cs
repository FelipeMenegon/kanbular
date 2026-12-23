using System.Globalization;
using System.Runtime.CompilerServices;
using Kanbular.Api.Localization;

namespace Kanbular.Api.Tests.Helpers;

// Os testes conferem as mensagens em português, qualquer que seja o idioma do computador
// (o do GitHub Actions é o inglês). Quem quer outro idioma usa o In("en").
public static class Language
{
    [ModuleInitializer]
    internal static void StartInPortuguese() =>
        CultureInfo.CurrentUICulture = CultureInfo.DefaultThreadCurrentUICulture = CultureInfo.GetCultureInfo(Texts.DefaultLanguage);

    // using var _ = Language.In("es");
    public static IDisposable In(string language)
    {
        var before = CultureInfo.CurrentUICulture;
        CultureInfo.CurrentUICulture = CultureInfo.GetCultureInfo(language);
        return new Restore(before);
    }

    private sealed class Restore(CultureInfo before) : IDisposable
    {
        public void Dispose() => CultureInfo.CurrentUICulture = before;
    }
}
