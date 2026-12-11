namespace Kanbular.Api.Entities;

// Um pedido de colaboração entre duas pessoas. Enquanto AcceptedAt é null,
// é só uma solicitação; quando quem recebeu aceita, vira colaboração.
// Recusar (ou desfazer a colaboração) apaga a linha: dá pra pedir de novo depois.
public class Collaboration
{
    public int Id { get; set; }

    // quem enviou o pedido
    public int RequesterId { get; set; }

    // quem recebeu o pedido
    public int AddresseeId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // null = ainda pendente
    public DateTime? AcceptedAt { get; set; }
}
