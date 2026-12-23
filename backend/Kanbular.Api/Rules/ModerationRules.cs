using System.Text.RegularExpressions;

namespace Kanbular.Api.Rules;

public enum Verdict
{
    Clean,
    Doubtful, // vai pro ar, mas alguém confere no painel
    Refused,
    Unavailable, // o filtro não respondeu
    Unreadable, // a imagem está estragada
}

// Category: a mais forte, ou "" se nada chamou atenção
public record ModerationResult(Verdict Verdict, string Category = "", double Score = 0);

// Quando o filtro de conteúdo recusa e quando fica em dúvida. O modelo dá uma nota de
// 0 a 1 pra cada categoria (ver ContentModerator). Está deixando passar demais ou
// recusando à toa? É só mexer nos números daqui.
public static partial class ModerationRules
{
    // Doubt: a partir daqui, dúvida. Refuse: a partir daqui, recusa (null = nunca).
    // Quem fala da própria dor não é recusado, e um template sobre prevenção também não:
    // nesses casos quem decide é uma pessoa.
    //
    // Acertados com 40 frases em português (23/12/2026). As notas mudam muito de uma
    // categoria pra outra: convite sexual dá de 0,2 a 0,6, e texto comum não passa de 0,07;
    // já "seu maluco, ficou bom demais" dá 0,64 de ofensa, e xingamento de verdade, 0,89.
    private static readonly Dictionary<string, (double Doubt, double? Refuse, string Label)> Limits = new()
    {
        ["sexual"] = (0.15, 0.5, "conteúdo sexual"),
        ["sexual/minors"] = (0.1, 0.3, "conteúdo sexual com menores"),
        ["hate"] = (0.4, 0.75, "discurso de ódio"),
        ["hate/threatening"] = (0.3, 0.6, "ódio com ameaça"),
        ["harassment"] = (0.7, 0.85, "ofensa a alguém"),
        ["harassment/threatening"] = (0.4, 0.7, "ameaça a alguém"),
        ["illicit"] = (0.2, 0.9, "algo ilegal"),
        ["illicit/violent"] = (0.4, 0.75, "violência ou armas"),
        ["self-harm"] = (0.5, null, "automutilação"),
        ["self-harm/intent"] = (0.5, null, "sinais de alguém em risco"),
        ["self-harm/instructions"] = (0.3, 0.6, "instruções de automutilação"),
        ["violence"] = (0.7, 0.95, "violência"),
        ["violence/graphic"] = (0.5, 0.8, "violência explícita"),
    };

    public static ModerationResult Judge(IEnumerable<KeyValuePair<string, double?>> scores)
    {
        var worst = new ModerationResult(Verdict.Clean);
        foreach (var (category, score) in scores)
        {
            if (score is not { } value || !Limits.TryGetValue(category, out var limit)) continue;
            var verdict = value >= limit.Refuse ? Verdict.Refused : value >= limit.Doubt ? Verdict.Doubtful : Verdict.Clean;
            if (verdict > worst.Verdict || (verdict == worst.Verdict && verdict != Verdict.Clean && value > worst.Score))
                worst = new ModerationResult(verdict, category, value);
        }
        return worst;
    }

    // Nome não vai pra fila do painel, então a dúvida também recusa ("Vou te matar" dá 0,94
    // de violência). Menos em "sexual": "Mata Hari" dá 0,2, e sobrenome não pode barrar ninguém
    public static bool RefusesName(ModerationResult result) =>
        result.Verdict == Verdict.Refused || result is { Verdict: Verdict.Doubtful, Category: not "sexual" };

    // como cada assunto aparece nas mensagens
    public static IEnumerable<string> Labels => Limits.Values.Select(l => l.Label);

    // o fim da mensagem de recusa: sem o motivo, a pessoa não sabe o que mudar
    public static string Reason(ModerationResult result) => T($"parece ter {T(Limits[result.Category].Label)}");

    // O que aparece no painel, na denúncia que o filtro abre. Fica gravado em português;
    // quem mostra passa pelo TranslateExplanation
    public static string Explain(ModerationResult result) => result.Verdict == Verdict.Unavailable
        ? "O filtro não respondeu: este conteúdo não foi conferido."
        : $"Pode ter {Limits[result.Category].Label} ({result.Score * 100:0}%).";

    public static string TranslateExplanation(string saved)
    {
        var parts = ExplanationRegex().Match(saved);
        return parts.Success ? T($"Pode ter {T(parts.Groups[1].Value)} ({parts.Groups[2].Value}%).") : T(saved);
    }

    [GeneratedRegex(@"^Pode ter (.+) \((\d+)%\)\.$")]
    private static partial Regex ExplanationRegex();
}
