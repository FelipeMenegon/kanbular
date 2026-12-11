using Kanbular.Api.Entities;

namespace Kanbular.Api.Dtos;

// o que a API devolve sobre um anexo (sem os bytes)
public record AttachmentResponse(int Id, int? TaskId, string FileName, string ContentType, long Size, DateTime CreatedAt)
{
    public static AttachmentResponse From(TaskAttachment a) =>
        new(a.Id, a.TaskId, a.FileName, a.ContentType, a.Size, a.CreatedAt);
}

// o arquivo em si, pro download. Só passa do service pro controller; não vira JSON.
public record AttachmentFile(string FileName, string ContentType, byte[] Data);
