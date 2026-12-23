namespace Kanbular.Api.Entities;

// Um quadro da página "Meus Projetos". Cada task pertence a um projeto.
public class Project
{
    public int Id { get; set; }

    // dono do projeto (Users.Id). Quem mais participa está em ProjectMember; o
    // que cada um pode fazer é decidido no Data/ProjectAccess.cs.
    public int OwnerId { get; set; }

    public string Name { get; set; } = "";

    // cor e estilo da capa do card (os valores ficam no front: project.ts)
    public string Color { get; set; } = "purple";
    public string Style { get; set; } = "gradient";

    // favorito do dono; o de cada membro fica no ProjectMember dele
    public bool Favorite { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // o projeto principal: criado pelo próprio app (um por usuário), sempre o primeiro da lista.
    // As colunas dele são fixas (as 4 padrão) e ele não pode ser excluído;
    // as estatísticas usam só ele.
    public bool IsMain { get; set; }

    // Criado pelo "Usar template" do Marketplace (aba Marketplace de Meus Projetos)
    public bool FromTemplate { get; set; }

    // Cópia de um template cujo criador não deixa criar tarefas: todos (o dono
    // também) só movem e editam as que vieram, e as colunas são fixas.
    public bool TasksLocked { get; set; }

    // colunas do quadro, da esquerda pra direita
    public List<BoardColumn> Columns { get; set; } = [];

    // Aumenta 1 a cada mudança no quadro (ver Data/BoardWrite.cs). Vai junto em
    // cada aviso ao vivo: quem recebe a 8 sem ter visto a 7 sabe que perdeu algo.
    public long Version { get; set; }
}
