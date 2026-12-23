using System.Net;
using Kanbular.Api.Auth;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting.Internal;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kanbular.Api.Tests.Rules;

public class CaptchaVerifierTests
{
    private class Cloudflare(Func<CancellationToken, Task<HttpResponseMessage>> answer) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken stop) =>
            answer(stop);
    }

    private static Task<bool> AskAsync(Func<CancellationToken, Task<HttpResponseMessage>> answer) =>
        new CaptchaVerifier(
            new HttpClient(new Cloudflare(answer)) { Timeout = TimeSpan.FromMilliseconds(50) },
            new ConfigurationBuilder().AddInMemoryCollection([new("Captcha:SecretKey", "chave")]).Build(),
            new HostingEnvironment { EnvironmentName = "Production" },
            NullLogger<CaptchaVerifier>.Instance).IsHumanAsync("token", null);

    private static Task<HttpResponseMessage> Say(string body) =>
        Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body) });

    // recusar (a pessoa tenta de novo), nunca derrubar o login com um erro nosso
    [Fact]
    public async Task When_cloudflare_is_slow_down_or_strange_nobody_passes_and_nothing_breaks()
    {
        Assert.False(await AskAsync(async stop =>
        {
            await Task.Delay(TimeSpan.FromSeconds(30), stop);
            return await Say("""{"success":true}""");
        }));
        Assert.False(await AskAsync(_ => throw new HttpRequestException()));
        Assert.False(await AskAsync(_ => Say("<html>manutenção</html>")));
        Assert.True(await AskAsync(_ => Say("""{"success":true}""")));
    }
}
