using System.ComponentModel.DataAnnotations;

namespace Kanbular.Api.Rules;

// regras do cadastro e do perfil
public static class AuthRules
{
    public const int NameMaxLength = 80;
    public const int EmailMaxLength = 254;
    public const int PasswordMinLength = 6;

    // o teto evita que alguém mande uma senha gigante só pra pesar no hash
    public const int PasswordMaxLength = 128;

    // " Ana@X.com " e "ana@x.com" são o mesmo email
    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? ValidateName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) return "Nome é obrigatório";
        if (name.Trim().Length > NameMaxLength) return $"Nome pode ter no máximo {NameMaxLength} caracteres";
        return null;
    }

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? ValidateRegister(string? name, string? email, string? password)
    {
        if (ValidateName(name) is { } nameError) return nameError;

        if (string.IsNullOrWhiteSpace(email)) return "Email é obrigatório";

        var normalized = NormalizeEmail(email);
        if (normalized.Length > EmailMaxLength) return $"Email pode ter no máximo {EmailMaxLength} caracteres";
        if (!new EmailAddressAttribute().IsValid(normalized)) return "Email inválido";

        if (string.IsNullOrWhiteSpace(password)) return "Senha é obrigatória";
        if (password.Length < PasswordMinLength) return $"Senha deve ter pelo menos {PasswordMinLength} caracteres";
        if (password.Length > PasswordMaxLength) return $"Senha pode ter no máximo {PasswordMaxLength} caracteres";
        if (!password.Any(char.IsDigit)) return "Senha precisa ter pelo menos um número";
        if (!password.Any(c => !char.IsLetterOrDigit(c) && !char.IsWhiteSpace(c)))
            return "Senha precisa ter pelo menos um caractere especial";

        return null;
    }

    // nome da conta nova criada pelo Google: o nome que o Google mandou ou,
    // se não veio, a parte do e-mail antes do @ (cortado no tamanho máximo)
    public static string NameFromGoogle(string? googleName, string email)
    {
        var name = googleName?.Trim();
        if (string.IsNullOrEmpty(name)) name = email.Split('@')[0];
        return name.Length > NameMaxLength ? name[..NameMaxLength] : name;
    }
}
