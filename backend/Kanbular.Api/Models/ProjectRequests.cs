namespace Kanbular.Api.Models;

public record CreateProjectRequest(string Name, string Color, string Style);
public record UpdateProjectRequest(string Name, string Color, string Style, bool Favorite);

public static class ProjectRules
{
    public const int MaxNameLength = 60;

    public static readonly string[] Colors = ["purple", "blue", "teal", "green", "orange", "pink", "red"];
    public static readonly string[] Styles = ["gradient", "solid", "dashed"];

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? Validate(string name, string color, string style)
    {
        if (string.IsNullOrWhiteSpace(name)) return "O nome do projeto é obrigatório.";
        if (name.Trim().Length > MaxNameLength) return $"O nome pode ter até {MaxNameLength} caracteres.";
        if (!Colors.Contains(color)) return "Cor inválida.";
        if (!Styles.Contains(style)) return "Estilo inválido.";
        return null;
    }
}
