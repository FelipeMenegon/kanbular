namespace Kanbular.Api.Entities;

// Alguém denunciou um template do Marketplace, ou um comentário dele. Fica aqui até
// ser resolvida no painel: excluir o que foi denunciado leva a denúncia junto.
public class TemplateReport
{
    public int Id { get; set; }
    public int TemplateId { get; set; }

    // null = a denúncia é do template
    public int? CommentId { get; set; }

    // null = quem denunciou excluiu a conta, ou foi o filtro (TemplateRules.AutomaticReason)
    public int? ReporterId { get; set; }

    public string Reason { get; set; } = ""; // ver TemplateRules.ReportReasons
    public string Details { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
