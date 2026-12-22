using Kanbular.Api.Rules;

namespace Kanbular.Api.Entities;

// Uma coluna do quadro de um projeto. A task guarda a Key da coluna em que
// está (TaskItem.Status), por isso a Key nunca muda: renomear troca só o Name.
public class BoardColumn
{
    public int Id { get; set; }
    public int ProjectId { get; set; }

    // "backlog", "todo", "in-progress" e "done" nas colunas padrão;
    // nas criadas pela pessoa, um código gerado (ex.: "c3f9a1b2")
    public string Key { get; set; } = "";

    public string Name { get; set; } = "";

    // nome da cor (os valores ficam no front: styles/_column-colors.scss)
    public string Color { get; set; } = "gray";

    // ordem da esquerda pra direita
    public int Position { get; set; }

    // como as tasks aparecem: "newest", "oldest" ou "manual" (ver ColumnRules).
    // Fica na coluna, e não em cada navegador, pra todo mundo ver a mesma ordem.
    public string Sort { get; set; } = ColumnRules.SortNewest;
}
