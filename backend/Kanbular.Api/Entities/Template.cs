namespace Kanbular.Api.Entities;

// Um template do Marketplace: o modelo de um quadro que qualquer pessoa pode
// copiar. Não é um projeto. "Usar" cria um projeto novo com uma cópia das
// colunas e tarefas, então mudar ou excluir o template não mexe nas cópias.
public class Template
{
    public int Id { get; set; }

    // quem publicou (Users.Id). null = é do próprio Kanbular
    public int? OwnerId { get; set; }

    // só os do Kanbular têm: diz qual é no catálogo (ver OfficialTemplates)
    public string? OfficialKey { get; set; }

    // vira o nome do projeto de quem usa
    public string Title { get; set; } = "";
    public string Summary { get; set; } = "";
    public string Category { get; set; } = "";

    // a capa, igual à dos projetos (ver ProjectRules)
    public string Color { get; set; } = "purple";
    public string Style { get; set; } = "gradient";

    // false = quem usa só move e edita as tarefas que vieram (ver Project.TasksLocked)
    public bool AllowNewTasks { get; set; } = true;

    // título e resumo sem acento e em minúsculas: é aqui que a busca procura
    public string SearchText { get; set; } = "";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // da esquerda pra direita
    public List<TemplateColumn> Columns { get; set; } = [];
}

public class TemplateColumn
{
    public int Id { get; set; }
    public int TemplateId { get; set; }

    // vai igual pra cópia (ver BoardColumn.Key)
    public string Key { get; set; } = "";
    public string Name { get; set; } = "";
    public int Position { get; set; }

    // de cima pra baixo
    public List<TemplateTask> Tasks { get; set; } = [];
}

public class TemplateTask
{
    public int Id { get; set; }
    public int TemplateColumnId { get; set; }
    public string Title { get; set; } = "";
    public string Description { get; set; } = "";
    public string Priority { get; set; } = "low";
    public int Position { get; set; }
}
