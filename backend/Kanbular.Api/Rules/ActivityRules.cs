namespace Kanbular.Api.Rules;

// tipos de atividade do sino (os mesmos do front: shared/models/activity.ts)
public static class ActivityTypes
{
    public const string Created = "created";
    public const string Moved = "moved";
    public const string Edited = "edited";
    public const string Priority = "priority";
    public const string Attached = "attached";
}

public static class ActivityRules
{
    // quantas o sino mostra
    public const int ListLimit = 50;

    // depois disso a notificação é apagada
    public static readonly TimeSpan KeepFor = TimeSpan.FromDays(30);

    // Editar a mesma tarefa várias vezes seguidas vira uma notificação só, em
    // vez de encher o sino com "editou, editou, editou..."
    public static readonly TimeSpan MergeWindow = TimeSpan.FromMinutes(5);
}
