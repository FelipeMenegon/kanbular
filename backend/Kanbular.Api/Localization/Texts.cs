using System.Globalization;
using System.Runtime.CompilerServices;
using System.Text.RegularExpressions;

namespace Kanbular.Api.Localization;

// As mensagens da API no idioma de quem pediu. O português fica no próprio código e a
// tradução, em Translations.cs:
//
//   T("Projeto não encontrado.")
//   T($"O nome pode ter até {max} caracteres.")
//
// O idioma vem do pedido (?lang=en ou o cabeçalho Accept-Language, ver Program.cs). Os
// logs continuam em português: quem lê somos nós.
//
// O T vale em qualquer arquivo (ver o Using do Kanbular.Api.csproj). Só não guarde o
// resultado num campo estático: ele ficaria no idioma do primeiro pedido.
public static partial class Texts
{
    public const string DefaultLanguage = "pt-BR";
    public static readonly string[] Languages = [DefaultLanguage, "en", "es"];

    public static string T(string text) => Find(text) ?? text;

    // a prioridade faz o $"..." cair aqui: o "O nome pode ter até {0} caracteres." é a chave
    [OverloadResolutionPriority(1)]
    public static string T(FormattableString text) =>
        string.Format(CultureInfo.CurrentCulture, Find(text.Format) ?? text.Format, text.GetArguments());

    // Um texto que foi gravado no banco em português (o registro do painel): os números
    // voltam a ser {0}, {1}... e ele é procurado como os outros
    public static string TranslateStored(string text)
    {
        var numbers = new List<object>();
        var key = NumberRegex().Replace(text, match =>
        {
            numbers.Add(match.Value);
            return $"{{{numbers.Count - 1}}}";
        });
        return Find(key) is { } translation ? string.Format(translation, numbers.ToArray()) : text;
    }

    // null = em português, ou sem tradução
    private static string? Find(string key)
    {
        if (!Translations.All.TryGetValue(key, out var text)) return null;
        return CultureInfo.CurrentUICulture.TwoLetterISOLanguageName switch
        {
            "en" => text.En,
            "es" => text.Es,
            _ => null,
        };
    }

    [GeneratedRegex(@"\d+")]
    private static partial Regex NumberRegex();
}
