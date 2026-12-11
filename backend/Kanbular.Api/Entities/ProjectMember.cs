namespace Kanbular.Api.Entities;

// Alguém que participa de um projeto sem ser o dono (o dono fica em
// Project.OwnerId). Uma linha = "a pessoa UserId está no projeto ProjectId".
// Desfazer a colaboração entre o dono e essa pessoa apaga a linha.
public class ProjectMember
{
    public int Id { get; set; }

    public int ProjectId { get; set; }

    public int UserId { get; set; }

    public DateTime AddedAt { get; set; } = DateTime.UtcNow;
}
