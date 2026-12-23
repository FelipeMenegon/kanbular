using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Kanbular.Api.Errors;
using Kanbular.Api.Rules;

namespace Kanbular.Api.Services;

// O filtro de conteúdo pesado (sexo, ódio, violência...): pergunta à API de moderação
// da OpenAI, que é de graça. Passa por aqui o que todo mundo vê (o Marketplace, os nomes
// e as fotos de perfil) e as imagens anexadas nas tarefas. O texto dos projetos nunca sai
// do servidor: nele só entra a lista do ProfanityRules.
//
// Vai só o conteúdo, sem dizer de quem é. Os Termos (15.1) contam isso: mudou o que é
// enviado? Mude lá também.
public class ContentModerator
{
    public const string KeySetting = "Moderation:OpenAiKey";

    // o front desiste do cadastro em 15 segundos, e o captcha já pode gastar 8
    public static readonly TimeSpan TextTimeout = TimeSpan.FromSeconds(5);

    // um anexo tem até 5 MB, e ele precisa subir até a OpenAI
    public static readonly TimeSpan ImageTimeout = TimeSpan.FromSeconds(20);

    private const string Url = "https://api.openai.com/v1/moderations";

    // versão fixa: com a "latest", as notas (e os limites do ModerationRules) mudariam sozinhas
    private const string Model = "omni-moderation-2024-09-26";

    // Em pedaços: no meio de um texto grande, uma frase pesada perde nota. Menores que
    // isto pegariam um pouco mais, mas cada um conta no limite de pedidos por minuto.
    private const int MaxChunk = 300;

    private readonly HttpClient _http;
    private readonly string? _key;
    private readonly ILogger<ContentModerator> _logger;

    public ContentModerator(HttpClient http, IConfiguration config, ILogger<ContentModerator> logger)
    {
        _http = http;
        _key = config[KeySetting];
        _logger = logger;
    }

    public Task<ModerationResult> CheckTextAsync(params IEnumerable<string?> texts)
    {
        var chunks = Chunks(texts);
        return chunks.Count == 0 ? Task.FromResult(new ModerationResult(Verdict.Clean)) : AskAsync(chunks, TextTimeout);
    }

    // Foto de perfil ou anexo: na dúvida também não entra, porque trocar de imagem é fácil
    public async Task EnsureImageAllowedAsync(byte[] data, string contentType)
    {
        var url = $"data:{contentType};base64,{Convert.ToBase64String(data)}";
        var result = await AskAsync(new[] { new { type = "image_url", image_url = new { url } } }, ImageTimeout);
        if (result.Verdict == Verdict.Clean) return;

        throw new BadRequestException(result.Verdict switch
        {
            Verdict.Unavailable => T("Não deu para conferir a imagem agora. Tente de novo em alguns minutos."),
            Verdict.Unreadable => T("Não deu para abrir essa imagem. Escolha outra."),
            _ => T($"Essa imagem não é permitida: {ModerationRules.Reason(result)}. Escolha outra."),
        });
    }

    private async Task<ModerationResult> AskAsync(object input, TimeSpan timeout)
    {
        // sem chave, o filtro está desligado (o Program.cs avisa em produção)
        if (string.IsNullOrWhiteSpace(_key)) return new ModerationResult(Verdict.Clean);

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, Url);
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _key.Trim());
            request.Content = JsonContent.Create(new { model = Model, input });

            using var stop = new CancellationTokenSource(timeout);
            using var response = await _http.SendAsync(request, stop.Token);
            if (response.StatusCode == HttpStatusCode.TooManyRequests)
            {
                _logger.LogWarning("O filtro de conteúdo passou do limite de pedidos da OpenAI.");
                return new ModerationResult(Verdict.Unavailable);
            }
            if (response.StatusCode == HttpStatusCode.BadRequest
                && (await response.Content.ReadFromJsonAsync<Problem>())?.Error?.Code is "image_parse_error" or "invalid_image_format")
                return new ModerationResult(Verdict.Unreadable);
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("O filtro de conteúdo recebeu um erro da OpenAI ({Status}).", (int)response.StatusCode);
                return new ModerationResult(Verdict.Unavailable);
            }

            var results = (await response.Content.ReadFromJsonAsync<Answer>())?.Results;
            if (results is not { Count: > 0 } || results.Any(r => r?.Scores is not { Count: > 0 }))
            {
                _logger.LogError("O filtro de conteúdo recebeu uma resposta que não entende.");
                return new ModerationResult(Verdict.Unavailable);
            }

            var result = ModerationRules.Judge(results.SelectMany(r => r!.Scores!));
            // o motivo, nunca o conteúdo: log não é lugar disso
            if (result.Verdict != Verdict.Clean)
                _logger.LogInformation(
                    "Filtro de conteúdo: {Verdict} por {Category} ({Score:0.00})", result.Verdict, result.Category, result.Score);
            return result;
        }
        catch (Exception error) when (error is HttpRequestException or TaskCanceledException or JsonException)
        {
            _logger.LogError(error, "O filtro de conteúdo não respondeu.");
            return new ModerationResult(Verdict.Unavailable);
        }
    }

    // junta as linhas curtas, pra não mandar cem pedacinhos, e corta as longas
    private static List<string> Chunks(IEnumerable<string?> texts)
    {
        var chunks = new List<string>();
        var current = new StringBuilder();
        foreach (var text in texts)
        {
            var rest = text?.Trim() ?? "";
            while (rest.Length > 0)
            {
                var piece = TextRules.Cut(rest, MaxChunk);
                rest = rest[piece.Length..];
                if (current.Length > 0 && current.Length + piece.Length >= MaxChunk) Flush();
                if (current.Length > 0) current.Append('\n');
                current.Append(piece);
            }
        }
        if (current.Length > 0) Flush();
        return chunks;

        void Flush()
        {
            chunks.Add(current.ToString());
            current.Clear();
        }
    }

    // { "error": { "code": "invalid_image_format" } }
    private record Problem(ProblemError? Error);
    private record ProblemError(string? Code);

    // { "results": [{ "category_scores": { "sexual": 0.01, ... } }] }
    private record Answer(List<Result?>? Results);
    private record Result([property: JsonPropertyName("category_scores")] Dictionary<string, double?>? Scores);
}
