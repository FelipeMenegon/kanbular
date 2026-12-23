namespace Kanbular.Api.Dtos;

// ---------- o que chega (requests) ----------

// POST e PUT /api/templates: o template inteiro, sempre (editar substitui tudo)
public record SaveTemplateRequest(
    string Title,
    string Summary,
    string Category,
    string Color,
    string Style,
    bool AllowNewTasks,
    List<TemplateColumnRequest> Columns);

// Key: só vale a de uma das 4 colunas padrão ("todo", "done"...). Coluna criada
// pela pessoa vem sem, e a API sorteia uma.
public record TemplateColumnRequest(string? Key, string Name, List<TemplateTaskRequest> Tasks);
public record TemplateTaskRequest(string Title, string Description, string Priority);

public record TemplateCommentRequest(string Text);

// POST /api/templates/5/report e /api/templates/5/comments/9/report
public record TemplateReportRequest(string? Reason, string? Details = null);

// ---------- o que sai (responses) ----------

// quem publicou ou comentou: só o que é público
public record TemplateAuthor(string Name, AvatarResponse Avatar);

// Um card da grade. Official: é do próprio Kanbular. Mine: fui eu que publiquei.
// Liked: eu curti.
public record TemplateCardResponse(
    int Id,
    string Title,
    string Summary,
    string Category,
    string Color,
    string Style,
    bool AllowNewTasks,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    TemplateAuthor Author,
    bool Official,
    bool Mine,
    int Likes,
    bool Liked,
    int Uses,
    int Comments,
    List<TemplateColumnSummary> Columns);

public record TemplateColumnSummary(string Name, int Tasks);

// uma página da grade, e quantos existem no total
public record TemplatePage(List<TemplateCardResponse> Items, int Total);

// a página do template: o card e o quadro completo
public record TemplateResponse(TemplateCardResponse Card, List<TemplateColumnResponse> Columns);
public record TemplateColumnResponse(string Key, string Name, List<TemplateTaskResponse> Tasks);
public record TemplateTaskResponse(string Title, string Description, string Priority);

// CanDelete: quem escreveu e quem publicou o template podem excluir
public record TemplateCommentResponse(int Id, string Text, DateTime CreatedAt, TemplateAuthor Author, bool CanDelete);
