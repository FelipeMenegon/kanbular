namespace Kanbular.Api.Rules;

public static class ProjectRules
{
    public const int MaxNameLength = 60;

    // o do projeto principal: fica assim no banco, e o front traduz
    public const string MainName = "Principal";

    // quantos projetos cada pessoa pode criar. Folgado pra quem usa de verdade
    public const int MaxPerPerson = 100;

    public static readonly string[] Colors = ["purple", "blue", "teal", "green", "orange", "pink", "red"];
    public static readonly string[] Styles = ["gradient", "solid", "dashed"];

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? Validate(string name, string color, string style)
    {
        if (string.IsNullOrWhiteSpace(name)) return T("O nome do projeto é obrigatório.");
        if (name.Trim().Length > MaxNameLength) return T($"O nome pode ter até {MaxNameLength} caracteres.");
        if (!Colors.Contains(color)) return T("Cor inválida.");
        if (!Styles.Contains(style)) return T("Estilo inválido.");
        return ProfanityRules.Validate(name, T("no nome do projeto"));
    }
}
