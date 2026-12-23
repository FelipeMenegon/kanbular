namespace Kanbular.Api.Entities;

public class TaskAttachment
{
    public int Id { get; set; }

    // quem subiu o arquivo (Users.Id). Precisa ficar no próprio anexo porque a
    // imagem colada na descrição existe antes da task (TaskId null), e mesmo
    // assim só o dono pode vê-la.
    // null = a pessoa excluiu a conta, e o arquivo ficou no projeto de outra
    public int? OwnerId { get; set; }

    // null = imagem colada na descrição de uma task que ainda não foi salva
    public int? TaskId { get; set; }

    // true = imagem dentro da descrição ([[img:ID]]); false = arquivo da lista de anexos
    public bool Inline { get; set; }

    public string FileName { get; set; } = "";
    public string ContentType { get; set; } = "";
    public long Size { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // conteúdo do arquivo: só sai no download. As respostas em JSON usam o
    // AttachmentResponse (Dtos), que não tem os bytes.
    public byte[] Data { get; set; } = [];
}
