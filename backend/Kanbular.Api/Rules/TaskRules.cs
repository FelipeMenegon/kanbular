using Kanbular.Api.Entities;

namespace Kanbular.Api.Rules;

public static class TaskRules
{
    public const int MaxTitleLength = 100;
    public const int MaxDescriptionLength = 20_000;
    public const int MaxTasksPerProject = 2_000;
    public const int MaxLabels = 5;
    public const int MaxLabelLength = 24;
    public const int MaxChecklistItems = 50;
    public const int MaxChecklistTextLength = 200;
    public const int MaxComments = 500; // por tarefa
    public const int MaxCommentLength = 2_000;

    // quantos resultados a busca devolve (o total vem à parte)
    public const int SearchLimit = 20;

    public static readonly string[] Priorities = ["low", "medium", "high"];

    // Espaço entre a posição de uma task e a da próxima. Com esse vão, soltar
    // uma task entre outras duas é só usar o número do meio: grava uma linha em
    // vez da coluna inteira. Quando o vão acaba, a coluna é renumerada.
    public const int PositionStep = 65_536;

    // devolve a mensagem de erro, ou null se estiver tudo certo. null = campo não mudou
    public static string? Validate(
        string? title,
        string? priority,
        string? description = null,
        List<string>? labels = null,
        List<ChecklistItem>? checklist = null)
    {
        if (title is not null && string.IsNullOrWhiteSpace(title)) return T("O título da tarefa é obrigatório.");
        if (title is not null && title.Trim().Length > MaxTitleLength)
            return T($"O título pode ter até {MaxTitleLength} caracteres.");
        if (priority is not null && !Priorities.Contains(priority)) return T("Prioridade inválida.");
        if (description?.Length > MaxDescriptionLength)
            return T($"A descrição pode ter até {MaxDescriptionLength} caracteres.");

        if (labels?.Count > MaxLabels) return T($"Uma tarefa pode ter até {MaxLabels} etiquetas.");
        if (labels is not null && labels.Any(string.IsNullOrWhiteSpace)) return T("A etiqueta não pode ficar vazia.");
        if (labels is not null && labels.Any(l => l.Trim().Length > MaxLabelLength))
            return T($"A etiqueta pode ter até {MaxLabelLength} caracteres.");

        // o JSON pode trazer null no lugar de um item
        if (checklist?.Count > MaxChecklistItems) return T($"A checklist pode ter até {MaxChecklistItems} itens.");
        if (checklist is not null && checklist.Any(i => string.IsNullOrWhiteSpace(i?.Text)))
            return T("O item da checklist não pode ficar vazio.");
        if (checklist is not null && checklist.Any(i => i.Text.Trim().Length > MaxChecklistTextLength))
            return T($"O item da checklist pode ter até {MaxChecklistTextLength} caracteres.");

        return ProfanityRules.Validate(title, T("no título da tarefa"))
            ?? ProfanityRules.Validate(description, T("na descrição da tarefa"))
            ?? ProfanityRules.Validate(string.Join('\n', labels ?? []), T("nas etiquetas"))
            ?? ProfanityRules.Validate(string.Join('\n', checklist?.Select(i => i.Text) ?? []), T("na checklist"));
    }

    public static string? ValidateComment(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return T("Escreva um comentário.");
        if (text.Trim().Length > MaxCommentLength) return T($"O comentário pode ter até {MaxCommentLength} caracteres.");
        return ProfanityRules.Validate(text, T("nos comentários da tarefa"));
    }

    // " Casa ", "casa" e "CASA" são a mesma etiqueta: fica a primeira
    public static List<string> CleanLabels(List<string> labels) =>
        labels.Select(l => l.Trim()).DistinctBy(l => l.ToLowerInvariant()).ToList();

    public static List<ChecklistItem> CleanChecklist(List<ChecklistItem> checklist) =>
        checklist.Select(i => i with { Text = i.Text.Trim() }).ToList();

    // o que a busca compara: sem acento, em minúsculas e sem as linhas de imagem
    public static string SearchTextOf(string title, string description) =>
        TemplateRules.Normalize($"{title}\n{TemplateRules.CleanDescription(description)}");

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
