using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Kanbular.Api.Dtos;

namespace Kanbular.Api.Rules;

// regras do Marketplace (os limites se repetem no front: shared/models/template.ts)
public static partial class TemplateRules
{
    public const int MaxTitleLength = ProjectRules.MaxNameLength; // vira o nome do projeto
    public const int MaxSummaryLength = 300;
    public const int MaxTasks = 100;
    public const int MaxPerPerson = 50; // templates publicados por pessoa
    public const int MaxDescriptionLength = 2000;
    public const int MaxCommentLength = 500;
    public const int MaxReportLength = 500;

    public const int PageSize = 24;
    public const int CommentsPageSize = 30;

    // limite de publicações, usos e comentários por minuto (ver Program.cs)
    public const string RateLimitPolicy = "community";

    public static readonly string[] Categories =
        ["personal", "studies", "work", "health", "finance", "home", "creative", "other"];

    // motivos de denúncia (os textos ficam no front: shared/models/template.ts)
    public const string OtherReason = "other";
    public static readonly string[] ReportReasons =
        ["spam", "offensive", "sexual", "illegal", "copyright", "privacy", OtherReason];

    // a denúncia que o próprio filtro abre quando fica em dúvida (ver ContentModerator).
    // Fora da lista acima: ninguém pode mandar esta
    public const string AutomaticReason = "automatic";

    // ordem da grade
    public const string SortPopular = "popular";
    public const string SortLikes = "likes";
    public const string SortNewest = "newest";

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? Validate(SaveTemplateRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title)) return T("Dê um título ao template.");
        if (request.Title.Trim().Length > MaxTitleLength) return T($"O título pode ter até {MaxTitleLength} caracteres.");
        if (string.IsNullOrWhiteSpace(request.Summary)) return T("Conte em poucas palavras para que serve o template.");
        if (request.Summary.Trim().Length > MaxSummaryLength)
            return T($"O resumo pode ter até {MaxSummaryLength} caracteres.");
        if ((SpamRules.ValidateNoAds(request.Title, T("no título"))
                ?? SpamRules.ValidateNoAds(request.Summary, T("no resumo"))
                ?? ProfanityRules.Validate(request.Title, T("no título"))
                ?? ProfanityRules.Validate(request.Summary, T("no resumo"))) is { } textError) return textError;
        if (!Categories.Contains(request.Category)) return T("Categoria inválida.");
        if (!ProjectRules.Colors.Contains(request.Color)) return T("Cor inválida.");
        if (!ProjectRules.Styles.Contains(request.Style)) return T("Estilo inválido.");

        var columns = request.Columns;
        if (columns.Count == 0) return T("O template precisa ter pelo menos uma coluna.");
        if (columns.Count > ColumnRules.MaxColumns) return T($"Um template pode ter até {ColumnRules.MaxColumns} colunas.");
        // o JSON pode trazer null no lugar de uma coluna ou tarefa
        if (columns.Any(c => c?.Tasks is null || c.Tasks.Any(t => t is null))) return T("Template inválido.");
        if (columns.Sum(c => c.Tasks.Count) > MaxTasks) return T($"Um template pode ter até {MaxTasks} tarefas.");

        foreach (var column in columns)
        {
            if (ColumnRules.Validate(column.Name, "gray") is { } columnError) return columnError;

            foreach (var task in column.Tasks)
            {
                // "" e não null: aqui os dois campos são obrigatórios
                if (TaskRules.Validate(task.Title ?? "", task.Priority ?? "") is { } taskError) return taskError;
                if ((task.Description ?? "").Length > MaxDescriptionLength)
                    return T($"A descrição da tarefa pode ter até {MaxDescriptionLength} caracteres.");
                if (ProfanityRules.Validate(task.Description, T("na descrição da tarefa")) is { } wordError) return wordError;
            }
        }

        return null;
    }

    public static string? ValidateComment(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return T("Escreva um comentário.");
        if (text.Trim().Length > MaxCommentLength) return T($"O comentário pode ter até {MaxCommentLength} caracteres.");
        return SpamRules.ValidateNoAds(text, T("nos comentários")) ?? ProfanityRules.Validate(text, T("nos comentários"));
    }

    public static string? ValidateReport(string? reason, string? details)
    {
        if (!ReportReasons.Contains(reason)) return T("Escolha o motivo da denúncia.");
        if (reason == OtherReason && string.IsNullOrWhiteSpace(details)) return T("Conte o que há de errado.");
        if (details?.Trim().Length > MaxReportLength) return T($"Os detalhes podem ter até {MaxReportLength} caracteres.");
        return null;
    }

    // "Saúde " -> "saude": o texto guardado e o que a pessoa busca passam os dois por aqui
    public static string Normalize(string? text)
    {
        var letters = (text ?? "").Trim().Normalize(NormalizationForm.FormD)
            .Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark);
        return string.Concat(letters).ToLowerInvariant();
    }

    [GeneratedRegex(@"^\[\[img:\d+\]\]\n?", RegexOptions.Multiline)]
    private static partial Regex ImageLineRegex();

    // Tira as linhas [[img:ID]]: são imagens privadas de quem escreveu, que não
    // abririam pra mais ninguém (ver InlineImages)
    public static string CleanDescription(string? text) =>
        ImageLineRegex().Replace((text ?? "").Replace("\r", ""), "").Trim();
}
