using System.Text.Json.Serialization;

namespace Kanbular.Api.Models;

// Um quadro da página "Meus Projetos". Cada task pertence a um projeto.
public class Project
{
    public int Id { get; set; }

    // dono do projeto (Users.Id): só ele vê o projeto, as tasks e os anexos.
    // [JsonIgnore]: o front não precisa disso, ele só recebe os próprios projetos.
    [JsonIgnore]
    public int OwnerId { get; set; }

    public string Name { get; set; } = "";

    // cor e estilo da capa do card (os valores ficam no front: project.ts)
    public string Color { get; set; } = "purple";
    public string Style { get; set; } = "gradient";

    public bool Favorite { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // o projeto principal: criado pelo próprio app (um por usuário), sempre o primeiro da lista.
    // As colunas dele são fixas (as 4 padrão) e ele não pode ser excluído;
    // as estatísticas usam só ele.
    public bool IsMain { get; set; }

    // colunas do quadro, da esquerda pra direita
    public List<BoardColumn> Columns { get; set; } = [];
}
