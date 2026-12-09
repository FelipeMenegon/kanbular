namespace Kanbular.Api.Models;

// Uma coluna do quadro de um projeto. A task guarda a Key da coluna em que
// está (TaskItem.Status), por isso a Key nunca muda: renomear troca só o Name.
public class BoardColumn
{
    public int Id { get; set; }
    public int ProjectId { get; set; }

    // "backlog", "todo", "in-progress" e "done" nas colunas padrão;
    // nas criadas pela pessoa, um código gerado (ex.: "c3f9a1b2")
    public string Key { get; set; } = "";

    public string Name { get; set; } = "";

    // nome da cor (os valores ficam no front: styles/_column-colors.scss)
    public string Color { get; set; } = "gray";

    // ordem da esquerda pra direita
    public int Position { get; set; }
}

public record CreateColumnRequest(string Name, string Color);
public record UpdateColumnRequest(string Name, string Color);

public static class ColumnRules
{
    public const int MaxNameLength = 30;
    public const int MaxColumns = 10;

    // na ordem do arco-íris (a mesma do menu no front)
    public static readonly string[] Colors = ["gray", "red", "amber", "green", "teal", "blue", "purple", "pink"];

    // as colunas com que todo projeto começa (e as únicas do projeto principal)
    public static readonly (string Key, string Name, string Color)[] Defaults =
    [
        ("backlog", "Backlog", "gray"),
        ("todo", "A Fazer", "blue"),
        ("in-progress", "Em Andamento", "amber"),
        ("done", "Concluído", "green"),
    ];

    public static List<BoardColumn> CreateDefaults() =>
        Defaults.Select((c, i) => new BoardColumn { Key = c.Key, Name = c.Name, Color = c.Color, Position = i })
            .ToList();

    // código curto e único pra uma coluna nova
    public static string NewKey() => "c" + Guid.NewGuid().ToString("N")[..8];

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? Validate(string name, string color)
    {
        if (string.IsNullOrWhiteSpace(name)) return "O nome da coluna é obrigatório.";
        if (name.Trim().Length > MaxNameLength) return $"O nome pode ter até {MaxNameLength} caracteres.";
        if (!Colors.Contains(color)) return "Cor inválida.";
        return null;
    }
}
