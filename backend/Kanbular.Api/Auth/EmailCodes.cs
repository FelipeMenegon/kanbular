using System.Security.Cryptography;
using System.Text;
using Kanbular.Api.Errors;

namespace Kanbular.Api.Auth;

// Os códigos de 6 números que confirmam o e-mail da conta. Quem manda e confere é o
// EmailConfirmationService; aqui ficam só o sorteio, a validade e os limites.
//
// O código vale pra conta E pro e-mail: trocou o e-mail, o antigo não serve mais.
//
// AddSingleton: fica na memória, como o LoginAttempts. Reiniciou a API, a pessoa pede outro.
public class EmailCodes
{
    public static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(15);

    // entre um envio e o próximo (o front conta esse tempo no botão "Reenviar código")
    public static readonly TimeSpan Cooldown = TimeSpan.FromMinutes(1);

    // Códigos por hora, pra mesma conta e pro mesmo e-mail: ninguém usa o Kanbular pra
    // encher a caixa de outra pessoa, nem gasta sozinho os envios do dia
    public const int MaxPerHour = 5;

    // passou disso o código morre: chutar 1 milhão de combinações fica inviável
    public const int MaxFailures = 5;

    private static readonly TimeSpan Window = TimeSpan.FromHours(1);

    // passou disso, joga fora o que já venceu
    private const int CleanupAt = 10_000;

    private class Pending
    {
        public required string Email { get; init; }
        public required string Code { get; init; }
        public required DateTimeOffset SentAt { get; init; }
        public int Failures { get; set; }
    }

    private readonly Lock _lock = new();
    private readonly Dictionary<int, Pending> _pending = [];
    private readonly Dictionary<string, List<DateTimeOffset>> _sent = [];
    private readonly TimeProvider _time;

    public EmailCodes(TimeProvider time)
    {
        _time = time;
    }

    // Um código novo, que substitui o anterior. Code null = acabou de sair um: não manda
    // outro. Wait: quanto falta pra poder pedir de novo.
    public (string? Code, TimeSpan Wait) Create(int userId, string email)
    {
        lock (_lock)
        {
            var now = _time.GetUtcNow();
            if (_pending.TryGetValue(userId, out var last) && last.Email == email && now - last.SentAt < Cooldown)
                return (null, last.SentAt + Cooldown - now);

            Cleanup(now);

            var counters = CountersOf(userId, email).Select(key => SentBy(key, now)).ToList();
            if (counters.Any(sent => sent.Count >= MaxPerHour))
                throw new TooManyRequestsException(T("Muitos códigos pedidos. Espere uma hora e tente de novo."));
            foreach (var sent in counters) sent.Add(now);

            var code = RandomNumberGenerator.GetInt32(1_000_000).ToString("D6");
            _pending[userId] = new Pending { Email = email, Code = code, SentAt = now };
            return (code, Cooldown);
        }
    }

    // o e-mail não saiu: a pessoa pode tentar de novo na hora, e essa vez não conta
    public void Cancel(int userId, string email, string code)
    {
        lock (_lock)
        {
            if (!_pending.TryGetValue(userId, out var last) || last.Code != code) return;
            _pending.Remove(userId);
            foreach (var key in CountersOf(userId, email))
                if (_sent.TryGetValue(key, out var sent)) sent.Remove(last.SentAt);
        }
    }

    // Lança o motivo se não servir. Certo, o código some: vale uma vez só.
    public void Use(int userId, string email, string? typed)
    {
        // a pessoa pode colar com espaços ("123 456")
        var code = string.Concat((typed ?? "").Where(c => !char.IsWhiteSpace(c)));

        lock (_lock)
        {
            if (!_pending.TryGetValue(userId, out var last) || last.Email != email
                || _time.GetUtcNow() - last.SentAt > Lifetime || last.Failures >= MaxFailures)
                throw new BadRequestException(T("Esse código não vale mais. Peça outro."));

            if (!CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(code), Encoding.UTF8.GetBytes(last.Code)))
            {
                last.Failures++;
                throw new BadRequestException(last.Failures >= MaxFailures
                    ? T("Muitos códigos errados. Peça outro.")
                    : T("Código incorreto. Confira o e-mail mais recente."));
            }

            _pending.Remove(userId);
        }
    }

    private static string[] CountersOf(int userId, string email) => [$"conta {userId}", email];

    // os envios da última hora
    private List<DateTimeOffset> SentBy(string key, DateTimeOffset now)
    {
        if (!_sent.TryGetValue(key, out var sent)) _sent[key] = sent = [];
        sent.RemoveAll(at => now - at > Window);
        return sent;
    }

    private void Cleanup(DateTimeOffset now)
    {
        if (_pending.Count > CleanupAt)
            foreach (var (userId, code) in _pending)
                if (now - code.SentAt > Lifetime) _pending.Remove(userId);

        if (_sent.Count > CleanupAt)
            foreach (var (key, sent) in _sent)
                if (sent.All(at => now - at > Window)) _sent.Remove(key);
    }
}
