using Kanbular.Api.Rules;

namespace Kanbular.Api.Entities;

public class TaskItem
{
    public int Id { get; set; }
    public int ProjectId { get; set; }
    public string Title { get; set; } = "";
    public string Description { get; set; } = "";
    public string Priority { get; set; } = "low";
    public string Status { get; set; } = "backlog";
    public int Position { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // quem cuida da tarefa: alguém do projeto (null = ninguém)
    public int? AssigneeId { get; set; }

    // Etiquetas e checklist ficam na própria task, em JSON: são sempre lidos e
    // gravados junto com ela
    public List<string> Labels { get; set; } = [];
    public List<ChecklistItem> Checklist { get; set; } = [];

    // título e descrição sem acento e em minúsculas, pra busca (ver SetText)
    public string SearchText { get; set; } = "";

    // sempre por aqui: assim a busca nunca fica com o texto antigo
    public void SetText(string title, string description)
    {
        Title = title;
        Description = description;
        SearchText = TaskRules.SearchTextOf(title, description);
    }
}

public record ChecklistItem(string Text, bool Done);
