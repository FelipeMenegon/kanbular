namespace Kanbular.Api.Rules;

public static class TaskRules
{
    public const int MaxTitleLength = 100;

    public static readonly string[] Priorities = ["low", "medium", "high"];

    // Espaço entre a posição de uma task e a da próxima. Com esse vão, soltar
    // uma task entre outras duas é só usar o número do meio: grava uma linha em
    // vez da coluna inteira. Quando o vão acaba, a coluna é renumerada.
    public const int PositionStep = 65_536;

    // devolve a mensagem de erro, ou null se estiver tudo certo. null = campo não mudou
    public static string? Validate(string? title, string? priority)
    {
        if (title is not null && string.IsNullOrWhiteSpace(title)) return "O título da tarefa é obrigatório.";
        if (title is not null && title.Trim().Length > MaxTitleLength)
            return $"O título pode ter até {MaxTitleLength} caracteres.";
        if (priority is not null && !Priorities.Contains(priority)) return "Prioridade inválida.";
        return null;
    }

    // a posição entre as duas vizinhas (null = não tem vizinha daquele lado);
    // devolve null quando não cabe mais nenhum número ali
    public static int? PositionBetween(int? previous, int? next)
    {
        // long: a conta com int estouraria perto do limite
        long position = (previous, next) switch
        {
            (null, null) => 0,
            (null, { } n) => (long)n - PositionStep,
            ({ } p, null) => (long)p + PositionStep,
            ({ } p, { } n) => p + ((long)n - p) / 2,
        };

        if (position is < int.MinValue or > int.MaxValue) return null;
        if (previous is not null && position <= previous) return null;
        if (next is not null && position >= next) return null;
        return (int)position;
    }
}
