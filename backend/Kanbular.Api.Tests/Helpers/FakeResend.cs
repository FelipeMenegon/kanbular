using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using Kanbular.Api.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kanbular.Api.Tests.Helpers;

// O "Resend" dos testes: guarda os e-mails em vez de mandar. Down = recusa tudo.
public class FakeResend : HttpMessageHandler
{
    public bool Down { get; set; }
    public List<JsonElement> Emails { get; } = [];
    public string LastCode => Regex.Match(Emails[^1].GetProperty("text").GetString()!, @"\d{6}").Value;

    // desligado, como sem a chave
    public static EmailSender Off() =>
        new(new HttpClient(new FakeResend()), new ConfigurationBuilder().Build(), NullLogger<EmailSender>.Instance);

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken stop)
    {
        // sem o User-Agent o Resend de verdade recusa
        if (Down || request.Headers.UserAgent.Count == 0) return new HttpResponseMessage(HttpStatusCode.TooManyRequests);

        Emails.Add(await request.Content!.ReadFromJsonAsync<JsonElement>(stop));
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = JsonContent.Create(new { id = "1" }) };
    }
}
