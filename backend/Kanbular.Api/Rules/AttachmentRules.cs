namespace Kanbular.Api.Rules;

// regras dos anexos: os mesmos valores ficam no front (shared/utils/attachments.ts)
public static class AttachmentRules
{
    public const long MaxFileSize = 5 * 1024 * 1024; // 5 MB por arquivo
    public const int MaxFilesPerTask = 5;

    // Tudo que a mesma pessoa pode guardar, somando anexos e imagens da descrição.
    // Os arquivos ficam no banco: sem um teto, uma conta só enchia o disco.
    public const long MaxStoragePerPerson = 200 * 1024 * 1024;

    // limite de downloads por minuto (ver Program.cs)
    public const string RateLimitPolicy = "download";

    // extensão -> content type. O tipo vem daqui, não do que o navegador mandou,
    // assim ninguém sobe um .html/.svg fingindo ser imagem.
    public static readonly IReadOnlyDictionary<string, string> AllowedTypes =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".png"] = "image/png",
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".gif"] = "image/gif",
            [".webp"] = "image/webp",
            [".pdf"] = "application/pdf",
            [".doc"] = "application/msword",
            [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            [".xls"] = "application/vnd.ms-excel",
            [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            [".ppt"] = "application/vnd.ms-powerpoint",
            [".pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            [".csv"] = "text/csv",
            [".txt"] = "text/plain",
        };

    // os únicos tipos que podem ser colados dentro da descrição
    public static bool IsImage(string contentType) => contentType.StartsWith("image/");

    // abrem direto no navegador; o resto sempre baixa
    public static bool OpensInline(string contentType) =>
        contentType.StartsWith("image/") || contentType == "application/pdf";

    // Confere o arquivo que chegou. Devolve a mensagem de erro, ou null se
    // estiver tudo certo. "out": além do retorno, a função entrega o nome limpo
    // (sem pastas) e o content type que saiu da tabela acima.
    public static string? Validate(string uploadedName, long size, out string fileName, out string contentType)
    {
        fileName = TextRules.WithoutControls(Path.GetFileName(uploadedName));
        contentType = "";

        if (size == 0) return T("Arquivo vazio.");
        if (size > MaxFileSize) return T($"O arquivo passa de {MaxFileSize / 1024 / 1024} MB.");
        if (!AllowedTypes.TryGetValue(Path.GetExtension(fileName), out var type))
            return T("Tipo de arquivo não permitido.");

        contentType = type;
        return ProfanityRules.Validate(fileName, T("no nome do arquivo"));
    }

    // Confere o começo do arquivo (a "assinatura" de cada formato): trocar o nome
    // de um arquivo qualquer pra .png não transforma ele em imagem.
    public static bool MatchesContent(string contentType, ReadOnlySpan<byte> data) => contentType switch
    {
        "image/png" => data.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47]),
        "image/jpeg" => data.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]),
        "image/gif" => data.StartsWith("GIF8"u8),
        "image/webp" => data.Length > 12 && data[..4].SequenceEqual("RIFF"u8) && data[8..12].SequenceEqual("WEBP"u8),
        // alguns programas escrevem outra coisa antes do %PDF
        "application/pdf" => data[..Math.Min(data.Length, 1024)].IndexOf("%PDF-"u8) >= 0,
        // csv e txt: texto não tem byte zero, a não ser em UTF-16, que começa com FF FE ou FE FF
        "text/csv" or "text/plain" => data.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xFE])
            || data.StartsWith((ReadOnlySpan<byte>)[0xFE, 0xFF])
            || !data.Contains((byte)0),
        // docx, xlsx e pptx são um zip por dentro
        _ when contentType.Contains("openxmlformats") => data.StartsWith((ReadOnlySpan<byte>)[0x50, 0x4B, 0x03, 0x04]),
        // doc, xls e ppt antigos; o Word também salva .doc em RTF
        _ => data.StartsWith((ReadOnlySpan<byte>)[0xD0, 0xCF, 0x11, 0xE0]) || data.StartsWith("{\\rtf"u8),
    };
}
