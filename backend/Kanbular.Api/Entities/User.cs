namespace Kanbular.Api.Entities;

public class User
{
    public int Id { get; set; }

    // nome completo (obrigatório)
    public string Name { get; set; } = "";

    // nome público: como aparece pros outros. Vazio = usa o primeiro nome
    public string DisplayName { get; set; } = "";

    // ex.: "ela/dela" (opcional)
    public string Pronouns { get; set; } = "";

    // cargo, ex.: "Desenvolvedora front-end" (opcional)
    public string JobTitle { get; set; } = "";

    // Avatar: a foto ou, sem ela, as iniciais sobre esta cor. Vazia = nunca salvou
    // (vale AvatarRules.DefaultColor).
    public string AvatarColor { get; set; } = "";

    // PhotoId é o que aparece no endereço da foto: sorteado de novo a cada troca,
    // pro navegador dos outros nunca mostrar a antiga. null = sem foto
    public Guid? PhotoId { get; set; }
    public byte[]? Photo { get; set; }
    public string? PhotoType { get; set; } // ex.: "image/webp"

    public string Email { get; set; } = "";

    // vazio = conta criada pelo Google, que ainda não tem senha
    public string PasswordHash { get; set; } = "";

    // Quando ficou provado que o e-mail é da pessoa: pelo login do Google ou pelo
    // código (EmailConfirmationService). null = ninguém provou ainda: qualquer um pode criar conta com o e-mail dos outros.
    public DateTime? EmailConfirmedAt { get; set; }

    // código pra receber pedidos de colaboração (ver CollabRules). Único no
    // banco. null = a pessoa ainda não abriu o "Gere um código": é criado na
    // primeira vez que ela pede, e pode ser trocado por um novo.
    public string? CollabCode { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Prova do aceite dos Termos de Uso: qual versão a pessoa aceitou
    // (LegalRules.TermsVersion) e quando. Gravado ao criar a conta, com senha
    // ou pelo Google. null = conta criada antes de existir esse registro.
    public string? TermsVersion { get; set; }
    public DateTime? TermsAcceptedAt { get; set; }

    // bloqueada pelo painel de administração: não entra mais. null = liberada
    public DateTime? BlockedAt { get; set; }
}
