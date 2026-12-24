using System.Net.Http.Headers;

namespace Kanbular.Api.Services;

// Manda e-mails pelo Resend (resend.com). Sem a chave fica desligado: ninguém precisa
// confirmar o e-mail, e o site funciona como antes.
//
// O Resend recebe o endereço e o texto do e-mail. Os Termos (15.1) contam isso: mudou o que
// é enviado? Mude lá também.
public class EmailSender
{
    public const string KeySetting = "Email:ResendKey";

    // de qual endereço sai: precisa ser de um domínio verificado no Resend
    public const string FromSetting = "Email:From";

    // o de testes do Resend: só entrega pra própria dona da conta de lá
    private const string TestFrom = "onboarding@resend.dev";

    public static readonly TimeSpan Timeout = TimeSpan.FromSeconds(10);

    private const string Url = "https://api.resend.com/emails";

    private readonly HttpClient _http;
    private readonly string? _key;
    private readonly string _from;
    private readonly ILogger<EmailSender> _logger;

    public EmailSender(HttpClient http, IConfiguration config, ILogger<EmailSender> logger)
    {
        _http = http;
        _key = config[KeySetting];
        _from = config[FromSetting] is { Length: > 0 } from ? from.Trim() : TestFrom;
        _logger = logger;
    }

    public bool Enabled => !string.IsNullOrWhiteSpace(_key);

    // false = não saiu (o motivo vai pro log, sem o endereço da pessoa)
    public async Task<bool> SendAsync(string to, string subject, string text, string html)
    {
        if (!Enabled) return false;

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, Url);
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _key!.Trim());
            request.Headers.UserAgent.ParseAdd("Kanbular"); // sem ele, o Resend recusa
            request.Content = JsonContent.Create(new { from = $"Kanbular <{_from}>", to = new[] { to }, subject, text, html });

            using var response = await _http.SendAsync(request);
            if (response.IsSuccessStatusCode) return true;

            // 401: chave errada. 403: domínio não verificado. 429: acabou o limite do dia ou do mês
            _logger.LogError("O Resend recusou um e-mail ({Status}).", (int)response.StatusCode);
            return false;
        }
        catch (Exception error) when (error is HttpRequestException or TaskCanceledException)
        {
            _logger.LogError(error, "O Resend não respondeu.");
            return false;
        }
    }
}
