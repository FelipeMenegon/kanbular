using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.DataProtection;

namespace Kanbular.Api.Auth;

// Em que contas este navegador já entrou. Serve só pro limite de senhas erradas
// (LoginAttempts): quem já entrou daqui tem um limite próprio, então um estranho
// errando a senha de propósito não tranca a dona da conta pra fora.
//
// Fica num cookie criptografado, que só a API lê. Ele NÃO deixa ninguém entrar:
// a senha continua sendo pedida.
public class KnownDevices
{
    public const string Cookie = "kanbular_device";
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(365);

    private const int MaxAccounts = 10;

    public record Device(Guid Id, List<int> UserIds);

    private readonly IDataProtector _protector;

    public KnownDevices(IDataProtectionProvider provider)
    {
        _protector = provider.CreateProtector("Kanbular.KnownDevices");
    }

    // null = navegador novo, ou alguém mexeu no cookie
    public Device? Read(string? cookie)
    {
        if (string.IsNullOrEmpty(cookie)) return null;
        try
        {
            return JsonSerializer.Deserialize<Device>(_protector.Unprotect(cookie));
        }
        catch (Exception error) when (error is CryptographicException or FormatException or JsonException)
        {
            return null;
        }
    }

    // o cookie novo, com esta conta em primeiro lugar
    public string Remember(string? cookie, int userId)
    {
        var device = Read(cookie) ?? new Device(Guid.NewGuid(), []);
        List<int> accounts = [userId, .. device.UserIds.Where(id => id != userId)];
        return _protector.Protect(JsonSerializer.Serialize(device with { UserIds = accounts.Take(MaxAccounts).ToList() }));
    }
}
