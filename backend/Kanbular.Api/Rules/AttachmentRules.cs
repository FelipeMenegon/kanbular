namespace Kanbular.Api.Rules;

// regras dos anexos: os mesmos valores ficam no front (shared/utils/attachments.ts)
public static class AttachmentRules
{
    public const long MaxFileSize = 5 * 1024 * 1024; // 5 MB por arquivo
    public const int MaxFilesPerTask = 5;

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
        fileName = Path.GetFileName(uploadedName);
        contentType = "";

        if (size == 0) return "Arquivo vazio.";
        if (size > MaxFileSize) return $"O arquivo passa de {MaxFileSize / 1024 / 1024} MB.";
        if (!AllowedTypes.TryGetValue(Path.GetExtension(fileName), out var type))
            return "Tipo de arquivo não permitido.";

        contentType = type;
        return null;
    }
}
