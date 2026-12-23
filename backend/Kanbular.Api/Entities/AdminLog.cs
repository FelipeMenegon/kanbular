namespace Kanbular.Api.Entities;

// O que foi feito no painel de administração, e as tentativas de entrar nele.
// As contas aparecem só pelo número: se uma for excluída, o e-mail some mesmo.
public class AdminLog
{
    public const int IpMaxLength = 45; // o tamanho de um IPv6 completo

    public int Id { get; set; }
    public DateTime At { get; set; } = DateTime.UtcNow;
    public string Action { get; set; } = "";
    public string Ip { get; set; } = "";
}
