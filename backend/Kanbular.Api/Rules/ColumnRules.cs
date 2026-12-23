using Kanbular.Api.Entities;

namespace Kanbular.Api.Rules;

public static class ColumnRules
{
    public const int MaxNameLength = 30;
    public const int MaxColumns = 10;

    // na ordem do arco-íris (a mesma do menu no front)
    public static readonly string[] Colors = ["gray", "red", "amber", "green", "teal", "blue", "purple", "pink"];

    // ordem das tasks na coluna. Arrastar uma task deixa a coluna em "manual"
    public const string SortNewest = "newest";
    public const string SortOldest = "oldest";
    public const string SortManual = "manual";
    public static readonly string[] Sorts = [SortNewest, SortOldest, SortManual];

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

    // As colunas de fábrica ficam no banco em português, e o front traduz pro idioma de cada
    // pessoa do projeto. Sem isto, trocar só a cor da "Done" gravaria o nome em inglês
    public static string StoredName(string key, string name) =>
        Defaults.FirstOrDefault(d => d.Key == key && T(d.Name) == name).Name ?? name;

    // código curto e único pra uma coluna nova
    public static string NewKey() => "c" + Guid.NewGuid().ToString("N")[..8];

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? Validate(string name, string color)
    {
        if (string.IsNullOrWhiteSpace(name)) return T("O nome da coluna é obrigatório.");
        if (name.Trim().Length > MaxNameLength) return T($"O nome pode ter até {MaxNameLength} caracteres.");
        if (!Colors.Contains(color)) return T("Cor inválida.");
        return ProfanityRules.Validate(name, T("no nome da coluna"));
    }
}
