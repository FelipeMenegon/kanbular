using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Kanbular.Api.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kanbular.Api.Tests.Helpers;

// A "OpenAI" dos testes: dá a nota que o teste escolheu e anota o que recebeu.
// Down = fora do ar. ImageError = ela não conseguiu abrir a imagem.
public class FakeModeration : HttpMessageHandler
{
    public Dictionary<string, double> Scores { get; set; } = new() { ["sexual"] = 0.01 };
    public bool Down { get; set; }
    public string? ImageError { get; set; }
    public List<JsonElement> Requests { get; } = [];

    public ContentModerator Moderator(string? key = "chave") => new(
        new HttpClient(this),
        new ConfigurationBuilder().AddInMemoryCollection([new(ContentModerator.KeySetting, key)]).Build(),
        NullLogger<ContentModerator>.Instance);

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken stop)
    {
        Requests.Add(await request.Content!.ReadFromJsonAsync<JsonElement>(stop));
        if (Down) return new HttpResponseMessage(HttpStatusCode.InternalServerError);
        if (ImageError is not null)
            return new HttpResponseMessage(HttpStatusCode.BadRequest)
            {
                Content = JsonContent.Create(new { error = new { code = ImageError } }),
            };
        return new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = JsonContent.Create(new { results = new[] { new { category_scores = Scores } } }),
        };
    }
}
