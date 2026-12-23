using System.Security.Cryptography;

namespace Kanbular.Api.Admin;

// Senhas e endereços sorteados. RandomNumberGenerator é o sorteio próprio pra
// segurança: ao contrário do Random, não dá pra prever o próximo.
public static class Secrets
{
    // sem 0/o, 1/l/i: dá pra ler em voz alta e digitar sem confundir
    private const string Alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
    private const string Digits = "23456789";

    // ex.: "sala-k7m2p9xwqdr4"
    public static string NewPath() => $"sala-{Pick(Alphabet, 12)}";

    // senha provisória de um usuário. O número no fim e os traços cumprem o AuthRules
    public static string NewUserPassword() => $"{Pick(Alphabet, 5)}-{Pick(Alphabet, 5)}-{Pick(Alphabet, 4)}{Pick(Digits, 1)}";

    private static string Pick(string from, int length) => RandomNumberGenerator.GetString(from, length);
}
