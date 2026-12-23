namespace Kanbular.Api.Entities;

// O que a comunidade faz com um template.

// A chave é o par (template, pessoa): o banco garante uma curtida por pessoa
public class TemplateLike
{
    public int TemplateId { get; set; }
    public int UserId { get; set; }
}

// Quem já usou. Também é uma linha por pessoa: usar de novo não soma
public class TemplateUse
{
    public int TemplateId { get; set; }
    public int UserId { get; set; }
}

public class TemplateComment
{
    public int Id { get; set; }
    public int TemplateId { get; set; }
    public int AuthorId { get; set; }
    public string Text { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
