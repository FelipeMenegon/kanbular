namespace Kanbular.Api.Entities;

// Uma coluna em que um membro do projeto NÃO pode mexer. Sem nenhuma linha, a
// pessoa mexe em todas: por isso coluna nova já nasce liberada.
// Tirar a pessoa do projeto, ou excluir a coluna, apaga a linha.
public class MemberBlockedColumn
{
    public int ProjectMemberId { get; set; }

    public int ColumnId { get; set; }
}
