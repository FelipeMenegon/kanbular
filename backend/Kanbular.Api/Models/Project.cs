namespace Kanbular.Api.Models;

// Um quadro da página "Meus Projetos". Cada task pertence a um projeto.
public class Project
{
    public int Id { get; set; }
    public string Name { get; set; } = "";

    // cor e estilo da capa do card (os valores ficam no front: project.ts)
    public string Color { get; set; } = "purple";
    public string Style { get; set; } = "gradient";

    public bool Favorite { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
