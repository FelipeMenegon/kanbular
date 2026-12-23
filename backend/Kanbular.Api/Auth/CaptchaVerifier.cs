using System.Text.Json;

namespace Kanbular.Api.Auth;

// Confere o captcha (Cloudflare Turnstile).
//
// Como funciona: o widget na tela do login faz um teste rápido no navegador
// (na maioria das vezes sem a pessoa precisar clicar em nada) e entrega um
// token. O Angular manda esse token junto com e-mail e senha. Aqui a API
// pergunta à Cloudflare se o token é válido. Só a API sabe a chave secreta,
// então um robô não consegue inventar um token que passe.
public class CaptchaVerifier
{
    // o front desiste do login em 15 segundos: a resposta precisa sair antes
    public static readonly TimeSpan Timeout = TimeSpan.FromSeconds(8);

    private const string VerifyUrl = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

    private readonly HttpClient _http;
    private readonly IConfiguration _config;
    private readonly IHostEnvironment _environment;
    private readonly ILogger<CaptchaVerifier> _logger;

    public CaptchaVerifier(
        HttpClient http,
        IConfiguration config,
        IHostEnvironment environment,
        ILogger<CaptchaVerifier> logger)
    {
        _http = http;
        _config = config;
        _environment = environment;
        _logger = logger;
    }

    public async Task<bool> IsHumanAsync(string? token, string? ip)
    {
        var secret = _config["Captcha:SecretKey"];

        // sem chave: em desenvolvimento deixa passar (com aviso no log);
        // em produção recusa, pra ninguém subir o site sem captcha por engano
        if (string.IsNullOrEmpty(secret))
        {
            _logger.LogWarning("Captcha:SecretKey não configurada: o captcha não está sendo conferido.");
            return _environment.IsDevelopment();
        }

        // o token do Turnstile tem no máximo 2048 caracteres
        if (string.IsNullOrWhiteSpace(token) || token.Length > 2048) return false;

        var form = new Dictionary<string, string>
        {
            ["secret"] = secret,
            ["response"] = token,
        };
        if (ip is not null) form["remoteip"] = ip;

        try
        {
            var response = await _http.PostAsync(VerifyUrl, new FormUrlEncodedContent(form));
            if (!response.IsSuccessStatusCode) return false;

            var result = await response.Content.ReadFromJsonAsync<VerifyResponse>();
            return result?.Success == true;
        }
        catch (Exception error) when (error is HttpRequestException or TaskCanceledException or JsonException)
        {
            // Cloudflare fora do ar, lenta demais ou respondendo outra coisa: na dúvida, não deixa passar
            _logger.LogError(error, "Não foi possível conferir o captcha.");
            return false;
        }
    }

    // a Cloudflare responde um JSON como { "success": true, ... }; só usamos o success
    private record VerifyResponse(bool Success);
}
