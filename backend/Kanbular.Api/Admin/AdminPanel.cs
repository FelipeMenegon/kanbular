using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Microsoft.AspNetCore.Identity;

namespace Kanbular.Api.Admin;

// O painel de administração: o endereço secreto, a senha e quem está dentro.
//
// O repositório é público, então nem o endereço nem a senha aparecem aqui: os
// dois vêm da configuração (user-secrets em desenvolvimento, variáveis de
// ambiente no servidor) e são criados com "dotnet run -- painel". Da senha fica
// só o hash. Sem essa configuração o painel não existe: tudo responde 404.
//
// Só a primeira conta criada no site abre o painel (OwnerId), e ainda assim com a
// senha dele. Nenhuma outra conta consegue virar administradora.
//
// AddSingleton: as sessões ficam na memória. Reiniciou a API, entra de novo.
public partial class AdminPanel
{
    public const string PathSetting = "Admin:Path";
    public const string PasswordSetting = "Admin:PasswordHash";

    // O banco numera as contas em ordem e nunca repete um número: a 1 é a primeira.
    // Número fixo, e não "a mais antiga": se ela for excluída, ninguém herda o acesso.
    public const int OwnerId = 1;

    // o limite vale pro servidor inteiro, e não por IP: trocar de endereço não
    // dá mais chances a quem está chutando
    public const int MaxAttempts = 5;
    public static readonly TimeSpan LockTime = TimeSpan.FromMinutes(15);

    // sai sozinho depois de 30 min parado, ou 8 h no total
    public static readonly TimeSpan IdleTime = TimeSpan.FromMinutes(30);
    public static readonly TimeSpan MaxTime = TimeSpan.FromHours(8);

    public const int PasswordMinLength = 10;
    public const int PasswordMaxLength = 128;

    // o hasher pede um User, mas não usa nada dele
    private static readonly User Nobody = new();
    private static readonly PasswordHasher<User> Hasher = new();

    private record Session(DateTimeOffset StartedAt, DateTimeOffset LastSeenAt);

    private readonly byte[]? _path;
    private readonly string? _passwordHash;
    private readonly TimeProvider _time;

    // a chave é o hash do token: nem um despejo da memória entrega um cookie que vale
    private readonly ConcurrentDictionary<string, Session> _sessions = new();

    private readonly Lock _lock = new();
    private int _attempts;
    private DateTimeOffset _lockedUntil;

    public AdminPanel(IConfiguration config, TimeProvider time, ILogger<AdminPanel> logger)
    {
        _time = time;

        var path = config[PathSetting];
        var hash = config[PasswordSetting];
        if (string.IsNullOrEmpty(path) && string.IsNullOrEmpty(hash)) return;

        if (path is null || !PathPattern().IsMatch(path) || string.IsNullOrEmpty(hash))
        {
            logger.LogWarning("Painel desligado: confira Admin:Path e Admin:PasswordHash (rode com \"painel\")");
            return;
        }

        _path = Encoding.UTF8.GetBytes(path);
        _passwordHash = hash;
    }

    // Pelo menos 16 caracteres: difícil de adivinhar, e maior que qualquer página
    // do site (o front usa o mesmo tamanho pra saber quando perguntar: panel.guard.ts)
    [GeneratedRegex("^[a-z0-9-]{16,64}$")]
    private static partial Regex PathPattern();

    public static bool IsValidPath(string? path) => path is not null && PathPattern().IsMatch(path);

    // devolve a mensagem de erro, ou null se a senha serve
    public static string? ValidatePassword(string password)
    {
        if (password.Length < PasswordMinLength) return $"Use pelo menos {PasswordMinLength} caracteres.";
        if (password.Length > PasswordMaxLength) return $"Use no máximo {PasswordMaxLength} caracteres.";
        if (password.Distinct().Count() < 5) return "Repetitiva demais: misture mais caracteres."; // "1111111111"
        return null;
    }

    public static string HashPassword(string password) => Hasher.HashPassword(Nobody, password);

    // FixedTimeEquals: demora o mesmo tanto errando no começo ou no fim, pra o
    // relógio não ajudar a adivinhar letra por letra
    public bool IsPath(string? path) =>
        _path is not null && path is not null
        && CryptographicOperations.FixedTimeEquals(_path, Encoding.UTF8.GetBytes(path));

    // devolve o token que vai no cookie, ou null se a senha está errada
    public string? SignIn(string? password)
    {
        // conta a tentativa ANTES de conferir: mandar muitas ao mesmo tempo não
        // fura o limite
        lock (_lock)
        {
            var now = _time.GetUtcNow();
            if (now < _lockedUntil)
                throw new TooManyRequestsException(T("Muitas tentativas. Espere 15 minutos e tente de novo."));

            if (++_attempts >= MaxAttempts)
            {
                _attempts = 0;
                _lockedUntil = now + LockTime;
            }
        }

        if (_passwordHash is null || string.IsNullOrEmpty(password) || password.Length > PasswordMaxLength
            || Hasher.VerifyHashedPassword(Nobody, _passwordHash, password) == PasswordVerificationResult.Failed)
            return null;

        lock (_lock)
        {
            _attempts = 0;
            _lockedUntil = default;
        }

        RemoveExpired();
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        _sessions[KeyOf(token)] = new Session(_time.GetUtcNow(), _time.GetUtcNow());
        return token;
    }

    public bool IsSignedIn(string? token)
    {
        if (string.IsNullOrEmpty(token)) return false;

        var key = KeyOf(token);
        if (!_sessions.TryGetValue(key, out var session)) return false;
        if (IsExpired(session))
        {
            _sessions.TryRemove(key, out _);
            return false;
        }

        // TryUpdate, e não "=": se a pessoa saiu bem agora, a sessão não volta
        _sessions.TryUpdate(key, session with { LastSeenAt = _time.GetUtcNow() }, session);
        return true;
    }

    public void SignOut(string? token)
    {
        if (!string.IsNullOrEmpty(token)) _sessions.TryRemove(KeyOf(token), out _);
    }

    private bool IsExpired(Session session)
    {
        var now = _time.GetUtcNow();
        return now - session.LastSeenAt > IdleTime || now - session.StartedAt > MaxTime;
    }

    private void RemoveExpired()
    {
        foreach (var (key, session) in _sessions)
            if (IsExpired(session)) _sessions.TryRemove(key, out _);
    }

    private static string KeyOf(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
