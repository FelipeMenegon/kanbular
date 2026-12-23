namespace Kanbular.Api.Rules;

// regras da foto, da cor e das iniciais do perfil
public static class AvatarRules
{
    // cor de quem ainda não escolheu uma (as opções são as mesmas dos projetos)
    public const string DefaultColor = "purple";

    // o front já manda a foto reduzida (160x160, uns 10 KB)
    public const int MaxPhotoBytes = 200 * 1024;

    private static readonly string[] PhotoTypes = ["image/webp", "image/png", "image/jpeg"];

    // "Ana Clara Souza" -> "AS"; "Ana" -> "A" (igual ao initialsOf do front)
    public static string InitialsOf(string name)
    {
        var words = name.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        if (words.Length == 0) return "";
        var last = words.Length > 1 ? words[^1][..1] : "";
        return (words[0][..1] + last).ToUpperInvariant();
    }

    // devolve a mensagem de erro, ou null se estiver tudo certo
    public static string? ValidateColor(string? color) =>
        color is null || ProjectRules.Colors.Contains(color) ? null : T("Cor inválida.");

    // "data:image/webp;base64,UklGR..." -> os bytes e o tipo. Devolve a mensagem
    // de erro, ou null se estiver tudo certo.
    public static string? ParsePhoto(string dataUrl, out byte[] data, out string contentType)
    {
        data = [];
        contentType = "";

        var type = PhotoTypes.FirstOrDefault(t => dataUrl.StartsWith($"data:{t};base64,", StringComparison.Ordinal));
        if (type is null) return T("A foto precisa ser PNG, JPG ou WebP.");

        var base64 = dataUrl[$"data:{type};base64,".Length..];
        // cada 4 letras do base64 são 3 bytes: dá pra recusar antes de converter
        if (base64.Length > (MaxPhotoBytes + 2) / 3 * 4) return T("A foto ficou grande demais.");

        var buffer = new byte[base64.Length / 4 * 3 + 3];
        if (!Convert.TryFromBase64String(base64, buffer, out var size) || !AttachmentRules.MatchesContent(type, buffer.AsSpan(0, size)))
            return T("Não deu para ler essa foto.");

        data = buffer[..size];
        contentType = type;
        return null;
    }
}
