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
        if (string.IsNullOrWhiteSpace(name)) return T("Nome é obrigatório");
        if (name.Trim().Length > NameMaxLength) return T($"Nome pode ter no máximo {NameMaxLength} caracteres");
        return SpamRules.ValidateNoAds(name, T("no nome")) ?? ProfanityRules.ValidateName(name, T("no nome"));
    }

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? ValidateEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return T("Email é obrigatório");

        var normalized = NormalizeEmail(email);
        if (normalized.Length > EmailMaxLength) return T($"Email pode ter no máximo {EmailMaxLength} caracteres");
        if (!new EmailAddressAttribute().IsValid(normalized)) return T("Email inválido");

        return null;
    }

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? ValidatePassword(string? password)
    {
        if (string.IsNullOrWhiteSpace(password)) return T("Senha é obrigatória");
        if (password.Length < PasswordMinLength) return T($"Senha deve ter pelo menos {PasswordMinLength} caracteres");
        if (password.Length > PasswordMaxLength) return T($"Senha pode ter no máximo {PasswordMaxLength} caracteres");
        if (!password.Any(char.IsDigit)) return T("Senha precisa ter pelo menos um número");
        if (!password.Any(c => !char.IsLetterOrDigit(c) && !char.IsWhiteSpace(c)))
            return T("Senha precisa ter pelo menos um caractere especial");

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
            return T($"Nome público pode ter no máximo {DisplayNameMaxLength} caracteres");
        if (pronouns?.Trim().Length > PronounsMaxLength)
            return T($"Pronomes podem ter no máximo {PronounsMaxLength} caracteres");
        if (jobTitle?.Trim().Length > JobTitleMaxLength)
            return T($"Cargo pode ter no máximo {JobTitleMaxLength} caracteres");

        return SpamRules.ValidateNoAds(displayName, T("no nome público"))
            ?? ProfanityRules.ValidateName(displayName, T("no nome público"))
            ?? ProfanityRules.Validate(pronouns, T("nos pronomes"))
            ?? ProfanityRules.Validate(jobTitle, T("no cargo"));
    }

    // nome da conta nova criada pelo Google: o nome que o Google mandou ou,
    // se não veio ou não pode, a parte do e-mail antes do @ (cortado no tamanho máximo)
    public static string NameFromGoogle(string? googleName, string email)
    {
        var name = new[] { googleName?.Trim(), email.Split('@')[0], T("Usuário") }.First(n =>
            !string.IsNullOrEmpty(n) && SpamRules.ValidateNoAds(n, "") is null && ProfanityRules.ValidateName(n, "") is null)!;
        return TextRules.Cut(name, NameMaxLength);
    }
}
