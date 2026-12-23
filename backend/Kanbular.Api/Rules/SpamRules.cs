using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Kanbular.Api.Rules;

// Anti-spam do que todo mundo vê: comentários e templates do Marketplace, e nomes.
// O limite por minuto (Program.cs) segura robô; aqui é o que passa devagar.
public static partial class SpamRules
{
    // conta nova publica menos: quem faz spam costuma criar uma conta só pra isso
    public static readonly TimeSpan NewAccountAge = TimeSpan.FromDays(3);
    public const int MaxCommentsPerDay = 50;
    public const int MaxCommentsPerDayNewAccount = 10;
    public const int MaxTemplatesPerDay = 10;
    public const int MaxTemplatesPerDayNewAccount = 3;

    // o mesmo texto em templates diferentes ("Adorei!") pode, mas não em todos
    public const int MaxSameComment = 3;

    public static bool IsNewAccount(DateTime createdAt, DateTime now) => now - createdAt < NewAccountAge;

    // devolve a mensagem de erro, ou null se estiver tudo certo. "where": "no título"
    public static string? ValidateNoAds(string? text, string where)
    {
        if (HasLink(text)) return T($"Links e e-mails não são permitidos {where}.");
        if (HasContact(text)) return T($"Telefone e pedidos de contato não são permitidos {where}.");
        return null;
    }

    // Pega "https://...", "www...", "loja.com", "ana@loja.com" e "bit.ly/abc". As
    // terminações que também aparecem quando falta um espaço ("gostei.me ajudou")
    // só contam com uma barra depois.
    public static bool HasLink(string? text) => LinkRegex().IsMatch(Visible(text));

    // Pega "(11) 98765-4321" e "me chama no zap". Só citar o WhatsApp pode, e "2024-2025"
    // não é telefone: número fixo só conta com o DDD entre parênteses.
    public static bool HasContact(string? text)
    {
        var plain = Plain(text);
        return PhoneRegex().IsMatch(plain) || ContactRegex().IsMatch(plain);
    }

    // "Compre  JÁ!!" e "compre já" são o mesmo comentário
    public static string Fingerprint(string text)
    {
        var letters = string.Concat(Plain(text).Where(char.IsLetterOrDigit));
        return letters.Length > 0 ? letters : text.Trim(); // só emoji ou pontuação
    }

    // minúsculo, sem acento e sem truques de letra
    public static string Plain(string? text) => TemplateRules.Normalize(Visible(text));

    // sem os caracteres invisíveis e com as letras no formato comum: "ｌｏｊａ．ｃｏｍ" -> "loja.com"
    private static string Visible(string? text) => string.Concat((text ?? "").Normalize(NormalizationForm.FormKC)
        .Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.Format));

    // (?!...): ASP.NET, ADO.NET e VB.NET são nomes de tecnologia, não sites
    [GeneratedRegex(
        @"https?://|\bwww\.|\b(?!(?:asp|ado|vb)\.net\b)[\w-]+\.(?:(?:com|net|org|br|xyz|shop|store|biz|ru)\b|(?:me|ly|gg|io|co|cc|to|tv|app|site|online|link|top|club|live)/)",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex LinkRegex();

    // nesta ordem: celular (com ou sem DDD), fixo e número com o código do país
    [GeneratedRegex(
        @"(?<!\d)(?:(?:\(?[1-9][1-9]\)?[\s.-]*)9[\s.-]?\d{4}[\s.-]?\d{4}|9[\s.-]?\d{4}[\s.-]\d{4}|\([1-9][1-9]\)\s*\d{4}[\s.-]?\d{4}|\+[1-9](?:[\s().-]?\d){9,13})(?!\d)")]
    private static partial Regex PhoneRegex();

    // o texto já chega minúsculo e sem acento
    [GeneratedRegex(
        @"\b(?:chama|chame|chamem|fala|fale|falem|manda|mande|mandem|segue|siga|sigam|add|adiciona|adicione)\s+(?:(?:eu|aqui|la|comigo|mensagem|msg|mensagens)\s+)?(?:(?:no|pelo|meu|o|via|la\s+no)\s+)?(?:meu\s+)?(?:zap|zapzap|whats|whats\s?app|wpp|telegram|insta|instagram|pv|privado|direct|dm|inbox)\b"
        + @"|\bmeu\s+(?:zap|whats|whats\s?app|wpp|telegram|insta|instagram)\s*(?::|e\b|eh\b)")]
    private static partial Regex ContactRegex();
}
