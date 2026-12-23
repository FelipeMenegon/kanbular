namespace Kanbular.Api.Entities;

// Um comentário numa tarefa (não confundir com o TemplateComment, do Marketplace)
public class TaskComment
{
    public int Id { get; set; }
    public int TaskId { get; set; }

    // null = a pessoa excluiu a conta: o comentário fica, sem o nome dela
    public int? AuthorId { get; set; }

    public string Text { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
