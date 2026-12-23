using System.Text.RegularExpressions;

namespace Kanbular.Api.Rules;

// Palavrão em nome, template e quadro. É conferido aqui mesmo: o texto dos projetos não
// sai do servidor. E a OpenAI (ContentModerator) avalia o sentido da frase
// e deixa passar o palavrão solto: "Merda" como nome recebe nota baixa.
//
// Ficam de fora as palavras que também são outra coisa: Pinto, Rego e Rola são
// sobrenomes, e "Cu" sozinho numa frase pode ser o cobre.
public static partial class ProfanityRules
{
    // devolve a mensagem de erro, ou null se estiver tudo certo. "where": "no título"
    public static string? Validate(string? text, string where) =>
        HasProfanity(text) ? T($"Palavrões não são permitidos {where}.") : null;

    // Só em nome: "Estuprador" não é palavrão, e um template sobre prevenção pode usar
    public static string? ValidateName(string? name, string where) =>
        Validate(name, where) ?? (Matches(OffensiveNamesRegex(), name) ? T($"Palavras ofensivas não são permitidas {where}.") : null);

    public static bool HasProfanity(string? text) => Matches(WordsRegex(), text);

    // com e sem trocar número por letra: "m3rda" precisa da troca, e "merda123" não pode ter
    private static bool Matches(Regex words, string? text)
    {
        var plain = SpamRules.Plain(text);
        return words.IsMatch(Simplify(plain)) || words.IsMatch(Simplify(Unmask(plain)));
    }

    private static string Unmask(string plain) => string.Concat(plain.Select(c => c switch
    {
        '0' => 'o', '1' => 'i', '3' => 'e', '4' or '@' => 'a', '5' or '$' => 's', '7' => 't',
        _ => c,
    }));

    // "m.e.r.d.a" e "merdaaa" viram "merda". O "rr" e o "gg" ficam: sem eles, "porá" e
    // "Níger" (o país) virariam palavrão
    private static string Simplify(string plain)
    {
        var joined = SpacedLettersRegex().Replace(plain, m => string.Concat(m.Value.Where(char.IsLetter)));
        return RepeatedRegex().Replace(joined, m => m.Value[..(m.Value[0] is 'r' or 'g' ? 2 : 1)]);
    }

    // três ou mais letras soltas seguidas: "p u t a"
    [GeneratedRegex(@"(?<![a-z])(?:[a-z][\s._*-]+){2,}[a-z](?![a-z])")]
    private static partial Regex SpacedLettersRegex();

    [GeneratedRegex(@"([a-z])\1+")]
    private static partial Regex RepeatedRegex();

    // Primeira parte: raízes que não existem em outra palavra. Segunda: só a palavra
    // inteira ("puta" não pode pegar "disputa" nem "computador")
    [GeneratedRegex(
        @"caralh|bucet|piroc|punhet|xoxot|xerec"
        + @"|(?<![a-z])(?:merd(?:a|as|inha|oso|osa)|bost(?:a|as|inha)|put(?:a|as|o|os|inha|inhas|aria|arias|ona)|porr(?:a|as|inha)"
        + @"|fod(?:a|as|er|ase|ido|ida|eu)|fud(?:er|ido|ida|eu)|boceta|bocetas|arrombad(?:o|a|os|as)|cacete|cuz(?:ao|oes|inho|uda|udo)"
        + @"|viad(?:o|os|inho|inhos|agem)|corn(?:o|os|a|as|udo)|vagabund(?:a|as)|boquet(?:e|es|eira)|siririca|esporr(?:ar|ada)"
        + @"|fdp|pqp|vsf|vtnc|krl|porn"
        + @"|(?:mother)?fuck(?:er|ers|ed|ing|you)?|shit|bitch|bitches|ashole|cunt|nigger|niggers|nigga|niggas|faggot|whore|slut|pusy|mierda|pendejo"
        + @"|(?:no|pro|seu|teu|meu)\s+cu)(?![a-z])"
        + @"|^\s*cu\s*$")]
    private static partial Regex WordsRegex();

    // As mesmas duas partes. "nazi" só inteira, por causa de Ignazio e Nazira
    [GeneratedRegex(
        @"hitler|himler|goebels|estupr|pedofil|pedophil|zoofil|necrofil|genocida"
        + @"|(?<![a-z])(?:(?:neo\s?)?nazi(?:s|sta|stas|smo)?|sieg\s+heil|rapist|terrorista|racista)(?![a-z])")]
    private static partial Regex OffensiveNamesRegex();
}
