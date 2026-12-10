using System.Text.Json.Serialization;

namespace Kanbular.Api.Models;

public class TaskAttachment
{
    public int Id { get; set; }

    // quem subiu o arquivo (Users.Id). Precisa ficar no próprio anexo porque a
    // imagem colada na descrição existe antes da task (TaskId null), e mesmo
    // assim só o dono pode vê-la.
    public int OwnerId { get; set; }

    // null = imagem colada na descrição de uma task que ainda não foi salva
    public int? TaskId { get; set; }

    // true = imagem dentro da descrição ([[img:ID]]); false = arquivo da lista de anexos
    public bool Inline { get; set; }

    public string FileName { get; set; } = "";
    public string ContentType { get; set; } = "";
    public long Size { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // conteúdo do arquivo: nunca vai no JSON, só no download
    [JsonIgnore]
    public byte[] Data { get; set; } = [];
}

// o que a API devolve sobre um anexo (sem os bytes)
public record AttachmentResponse(int Id, int? TaskId, string FileName, string ContentType, long Size, DateTime CreatedAt)
{
    public static AttachmentResponse From(TaskAttachment a) =>
        new(a.Id, a.TaskId, a.FileName, a.ContentType, a.Size, a.CreatedAt);
}
