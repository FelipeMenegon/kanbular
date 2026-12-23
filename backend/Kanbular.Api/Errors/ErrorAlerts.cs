using System.Collections.Concurrent;
using System.Net.Http.Json;
using System.Threading.Channels;

namespace Kanbular.Api.Errors;

// Manda os erros inesperados pra um canal do Discord ou do Slack, pra você ficar
// sabendo sem precisar abrir os logs. Desligado se Alerts:WebhookUrl estiver vazio.
//
// É um "logger" a mais: tudo que a API registra passa por aqui, e só os erros do
// próprio app (e as falhas críticas de qualquer lugar) viram mensagem. Os valores
// não vão junto, só o texto fixo do código e o tipo do erro: a mensagem sai do
// servidor, e nela não pode ir dado de ninguém.
public sealed class ErrorAlerts : ILoggerProvider
{
    public const string UrlSetting = "Alerts:WebhookUrl";

    // o mesmo erro mil vezes seguidas é uma mensagem só
    private static readonly TimeSpan RepeatAfter = TimeSpan.FromMinutes(10);

    private readonly Channel<string> _messages =
        Channel.CreateBounded<string>(new BoundedChannelOptions(50) { FullMode = BoundedChannelFullMode.DropWrite });
    private readonly ConcurrentDictionary<string, DateTime> _lastSent = new();
    private readonly HttpClient _http = new() { Timeout = TimeSpan.FromSeconds(10) };
    private readonly string _url;

    public ErrorAlerts(string url)
    {
        _url = url;
        _ = SendAllAsync();
    }

    public ILogger CreateLogger(string categoryName) => new AlertLogger(this, categoryName);

    private void Report(string category, string text, Exception? error)
    {
        // onde estourou: a primeira linha do rastro que é do nosso código
        var place = error?.StackTrace?.Split('\n').FirstOrDefault(line => line.Contains("Kanbular."))?.Trim();
        var message = $"⚠️ Kanbular: {text}\n{category}\n{error?.GetType().Name} {place}".Trim();

        var now = DateTime.UtcNow;
        if (_lastSent.TryGetValue(message, out var last) && now - last < RepeatAfter) return;
        _lastSent[message] = now;
        _messages.Writer.TryWrite(message.Length > 1500 ? message[..1500] : message);
    }

    private async Task SendAllAsync()
    {
        await foreach (var message in _messages.Reader.ReadAllAsync())
        {
            try
            {
                // o Discord lê "content" e o Slack lê "text"; cada um ignora o outro
                await _http.PostAsJsonAsync(_url, new { content = message, text = message });
            }
            catch (Exception)
            {
                // o aviso não saiu, mas o erro continua no log. Registrar esta falha
                // aqui faria ela voltar pra esta mesma fila
            }
        }
    }

    public void Dispose()
    {
        _messages.Writer.TryComplete();
        _http.Dispose();
    }

    private sealed class AlertLogger(ErrorAlerts alerts, string category) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel level) =>
            level == LogLevel.Critical || (level == LogLevel.Error && category.StartsWith("Kanbular."));

        public void Log<TState>(
            LogLevel level, EventId id, TState state, Exception? error, Func<TState, Exception?, string> formatter)
        {
            if (!IsEnabled(level)) return;

            // "{OriginalFormat}" é o texto do código, ainda com os {campos} sem preencher
            var text = (state as IReadOnlyList<KeyValuePair<string, object?>>)?
                .FirstOrDefault(p => p.Key == "{OriginalFormat}").Value as string;
            alerts.Report(category, text ?? "Erro inesperado", error);
        }
    }
}
