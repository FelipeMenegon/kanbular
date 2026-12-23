using System.Text.Json;
using System.Text.Json.Serialization;

namespace Kanbular.Api.Errors;

// Tira o caractere nulo (\0) de todo texto que chega. Ele não aparece na tela, e o
// PostgreSQL recusa guardar: sem isto, o pedido terminava em erro 500.
public class CleanTextConverter : JsonConverter<string>
{
    public override string? Read(ref Utf8JsonReader reader, Type type, JsonSerializerOptions options) =>
        reader.GetString()?.Replace("\0", "");

    public override void Write(Utf8JsonWriter writer, string value, JsonSerializerOptions options) =>
        writer.WriteStringValue(value);
}
