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

    public string Email { get; set; } = "";

    // vazio = conta criada pelo Google, que ainda não tem senha
    public string PasswordHash { get; set; } = "";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
