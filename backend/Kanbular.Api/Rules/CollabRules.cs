using System.Security.Cryptography;
using Kanbular.Api.Entities;

namespace Kanbular.Api.Rules;

// regras do código de colaboração
public static class CollabRules
{
    // sem 0/O e 1/I/L, que se confundem quando alguém digita o código
    public const string Alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    public const int CodeLength = 8;

    // limite de tentativas das rotas que recebem um código (ver Program.cs):
    // sem ele, daria pra testar códigos em massa até achar o de alguém
    public const string RateLimitPolicy = "collab";

    // sorteia 8 letras/números do Alphabet, ex.: "7X3Q9MKA".
    // RandomNumberGenerator é o sorteio criptográfico: ninguém consegue prever
    // o próximo código (o Random comum segue um padrão que dá pra adivinhar).
    public static string NewCode() => RandomNumberGenerator.GetString(Alphabet, CodeLength);

    // " 7x3q-9mka " e "7X3Q9MKA" são o mesmo código
    public static string NormalizeCode(string? code) =>
        new string((code ?? "").Where(char.IsLetterOrDigit).ToArray()).ToUpperInvariant();

    // recebe o código já normalizado; devolve a mensagem de erro, ou null se estiver certo
    public static string? ValidateCode(string code)
    {
        if (code.Length == 0) return T("Digite o código do colaborador");
        if (code.Length != CodeLength || !code.All(Alphabet.Contains))
            return T($"O código tem {CodeLength} letras e números, como 7X3Q-9MKA");

        return null;
    }

    // como a pessoa aparece pros outros: o nome público ou, se vazio, o primeiro nome
    public static string PublicName(string name, string displayName) =>
        !string.IsNullOrWhiteSpace(displayName) ? displayName.Trim() : name.Trim().Split(' ')[0];
}
