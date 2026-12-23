namespace Kanbular.Api.Entities;

// O que alguém fez num projeto compartilhado: é a lista do sino. Guarda o
// título e os nomes das colunas como eram na hora, pra notificação continuar
// certa mesmo se depois a tarefa for renomeada ou a coluna sumir.
public class ProjectActivity
{
    public int Id { get; set; }
    public int ProjectId { get; set; }

    // quem fez
    public int ActorId { get; set; }

    // um dos ActivityTypes (Rules/ActivityRules.cs)
    public string Type { get; set; } = "";

    // sem chave estrangeira: a notificação fica mesmo se a tarefa for apagada
    public int TaskId { get; set; }
    public string TaskTitle { get; set; } = "";

    // "moved": nomes das colunas. "assigned": ToColumn é o nome do novo responsável
    public string? FromColumn { get; set; }
    public string? ToColumn { get; set; }

    // "priority": a prioridade nova
    public string? Priority { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

// "esta pessoa já leu esta notificação". Sem linha = não lida.
public class ActivityRead
{
    public int ActivityId { get; set; }
    public int UserId { get; set; }
}
