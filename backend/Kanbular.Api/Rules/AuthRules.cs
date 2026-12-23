using System.ComponentModel.DataAnnotations;

namespace Kanbular.Api.Rules;

// regras do cadastro e do perfil
public static class AuthRules
{
    public const int NameMaxLength = 80;
    public const int DisplayNameMaxLength = 40;
    public const int PronounsMaxLength = 30;
    public const int JobTitleMaxLength = 80;
    public const int EmailMaxLength = 254;
    public const int PasswordMinLength = 8;

    // o teto evita que alguém mande uma senha gigante só pra pesar no hash
    public const int PasswordMaxLength = 128;

    // " Ana@X.com " e "ana@x.com" são o mesmo email
    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? ValidateName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) return "Nome é obrigatório";
        if (name.Trim().Length > NameMaxLength) return $"Nome pode ter no máximo {NameMaxLength} caracteres";
        return SpamRules.ValidateNoAds(name, "no nome") ?? ProfanityRules.ValidateName(name, "no nome");
    }

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? ValidateEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return "Email é obrigatório";

        var normalized = NormalizeEmail(email);
        if (normalized.Length > EmailMaxLength) return $"Email pode ter no máximo {EmailMaxLength} caracteres";
        if (!new EmailAddressAttribute().IsValid(normalized)) return "Email inválido";

        return null;
    }

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? ValidatePassword(string? password)
    {
        if (string.IsNullOrWhiteSpace(password)) return "Senha é obrigatória";
        if (password.Length < PasswordMinLength) return $"Senha deve ter pelo menos {PasswordMinLength} caracteres";
        if (password.Length > PasswordMaxLength) return $"Senha pode ter no máximo {PasswordMaxLength} caracteres";
        if (!password.Any(char.IsDigit)) return "Senha precisa ter pelo menos um número";
        if (!password.Any(c => !char.IsLetterOrDigit(c) && !char.IsWhiteSpace(c)))
            return "Senha precisa ter pelo menos um caractere especial";

        return null;
    }

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? ValidateRegister(string? name, string? email, string? password) =>
        ValidateName(name) ?? ValidateEmail(email) ?? ValidatePassword(password);

    // nome público, pronomes e cargo são opcionais
    public static string? ValidateProfile(string? name, string? displayName, string? pronouns, string? jobTitle)
    {
        if (ValidateName(name) is { } nameError) return nameError;
        if (displayName?.Trim().Length > DisplayNameMaxLength)
            return $"Nome público pode ter no máximo {DisplayNameMaxLength} caracteres";
        if (pronouns?.Trim().Length > PronounsMaxLength)
            return $"Pronomes podem ter no máximo {PronounsMaxLength} caracteres";
        if (jobTitle?.Trim().Length > JobTitleMaxLength)
            return $"Cargo pode ter no máximo {JobTitleMaxLength} caracteres";

        return SpamRules.ValidateNoAds(displayName, "no nome público")
            ?? ProfanityRules.ValidateName(displayName, "no nome público")
            ?? ProfanityRules.Validate(pronouns, "nos pronomes")
            ?? ProfanityRules.Validate(jobTitle, "no cargo");
    }

    // nome da conta nova criada pelo Google: o nome que o Google mandou ou,
    // se não veio ou não pode, a parte do e-mail antes do @ (cortado no tamanho máximo)
    public static string NameFromGoogle(string? googleName, string email)
    {
        var name = new[] { googleName?.Trim(), email.Split('@')[0], "Usuário" }.First(n =>
            !string.IsNullOrEmpty(n) && SpamRules.ValidateNoAds(n, "") is null && ProfanityRules.ValidateName(n, "") is null)!;
        return TextRules.Cut(name, NameMaxLength);
    }
}
