namespace Kanbular.Api.Entities;

// Um convite pra entrar num projeto, esperando resposta. Aceitar vira uma linha
// em ProjectMembers; recusar ou cancelar só apaga: dá pra convidar de novo depois.
public class ProjectInvite
{
    public int Id { get; set; }

    public int ProjectId { get; set; }

    // quem convidou: o dono ou um admin com permissão pra isso
    public int InviterId { get; set; }

    // quem foi convidado
    public int InviteeId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
