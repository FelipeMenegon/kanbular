namespace Kanbular.Api.Entities;

// Alguém que participa de um projeto sem ser o dono (o dono fica em
// Project.OwnerId). Uma linha = "a pessoa UserId está no projeto ProjectId".
// Desfazer a colaboração entre o dono e essa pessoa apaga a linha.
public class ProjectMember
{
    public int Id { get; set; }

    public int ProjectId { get; set; }

    public int UserId { get; set; }

    // admin mexe em todas as colunas e cuida das pessoas do projeto. O dono é
    // sempre admin, sem precisar de linha aqui
    public bool IsAdmin { get; set; }

    // Admin que pode convidar gente pro projeto: quem liga e desliga é o dono.
    // Membro comum nunca convida, então aqui é sempre false pra ele.
    public bool CanInvite { get; set; }

    // favorito desta pessoa (o do dono fica em Project.Favorite)
    public bool Favorite { get; set; }

    public DateTime AddedAt { get; set; } = DateTime.UtcNow;
}
