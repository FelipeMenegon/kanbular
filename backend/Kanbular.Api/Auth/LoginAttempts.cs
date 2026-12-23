using System.Collections.Concurrent;
using Kanbular.Api.Errors;

namespace Kanbular.Api.Auth;

// Limite de senhas erradas por CONTA. O limite por IP (Program.cs) não basta: quem
// troca de endereço a cada tentativa escapa dele.
//
// São contagens separadas (ver AuthService), pra um estranho não trancar a dona:
//   o e-mail             quem tenta entrar de um navegador desconhecido
//   navegador + conta    quem já entrou nela daquele navegador (KnownDevices)
//   a conta              quem já está logado e confirma a senha
//
// Conta igual pra e-mail que não existe, senão a mensagem diria quais têm conta.
// AddSingleton: fica na memória; reiniciou a API, zera.
public class LoginAttempts
{
    public const int MaxFailures = 10;
    public static readonly TimeSpan Window = TimeSpan.FromMinutes(15);

    // passou disso, joga fora as vencidas: ninguém enche a memória inventando e-mails
    private const int CleanupAt = 10_000;

    private record Attempts(int Count, DateTimeOffset Since);

    private readonly ConcurrentDictionary<string, Attempts> _attempts = new();
    private readonly TimeProvider _time;

    public LoginAttempts(TimeProvider time)
    {
        _time = time;
    }

    // Chamado ANTES de conferir a senha: já conta como tentativa. Contando depois,
    // mil pedidos ao mesmo tempo passariam todos antes do primeiro erro.
    public void Start(string who)
    {
        var now = _time.GetUtcNow();
        if (_attempts.Count > CleanupAt)
        {
            foreach (var (key, old) in _attempts)
                if (now - old.Since > Window) _attempts.TryRemove(key, out _);
        }

        var attempts = _attempts.AddOrUpdate(
            who,
            _ => new Attempts(1, now),
            (_, current) => now - current.Since > Window ? new Attempts(1, now) : current with { Count = current.Count + 1 });

        if (attempts.Count > MaxFailures)
            throw new TooManyRequestsException(T("Muitas senhas erradas nesta conta. Espere 15 minutos e tente de novo."));
    }

    // acertou: as tentativas anteriores não contam mais
    public void Succeeded(string who) => _attempts.TryRemove(who, out _);
}
