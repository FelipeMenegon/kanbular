using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Anexos das tasks e imagens coladas na descrição.
// IFormFile é o arquivo que veio no upload (multipart), já pronto pra ler.
public class AttachmentService
{
    private readonly AppDbContext _db;
    private readonly ILogger<AttachmentService> _logger;

    public AttachmentService(AppDbContext db, ILogger<AttachmentService> logger)
    {
        _db = db;
        _logger = logger;
    }

    // só a lista de anexos; as imagens da descrição aparecem no próprio texto
    public async Task<List<AttachmentResponse>> GetForTaskAsync(int userId, int taskId)
    {
        await EnsureTaskExistsAsync(userId, taskId);

        // o Select escolhe as colunas na própria consulta: os bytes (Data) nem saem do banco
        return await _db.Attachments
            .Where(a => a.TaskId == taskId && !a.Inline)
            .OrderBy(a => a.Id)
            .Select(a => new AttachmentResponse(a.Id, a.TaskId, a.FileName, a.ContentType, a.Size, a.CreatedAt))
            .ToListAsync();
    }

    // um arquivo por chamada, na lista de anexos da task
    public async Task<AttachmentResponse> UploadAsync(int userId, int taskId, IFormFile file)
    {
        await EnsureTaskExistsAsync(userId, taskId);

        var (fileName, contentType) = Validate(file);

        var count = await _db.Attachments.CountAsync(a => a.TaskId == taskId && !a.Inline);
        if (count >= AttachmentRules.MaxFilesPerTask)
            throw new BadRequestException($"Limite de {AttachmentRules.MaxFilesPerTask} anexos por tarefa.");

        return await SaveAsync(userId, file, fileName, contentType, taskId, inline: false);
    }

    // Imagem colada na descrição. Sobe na hora do Ctrl+V, ainda sem task: é ligada
    // à task quando a descrição com o [[img:ID]] é salva (TaskService -> InlineImages.SyncAsync).
    public async Task<AttachmentResponse> UploadInlineAsync(int userId, IFormFile file)
    {
        var (fileName, contentType) = Validate(file);
        if (!AttachmentRules.IsImage(contentType)) throw new BadRequestException("Só imagens podem ir na descrição.");

        await InlineImages.DeleteAbandonedAsync(_db);

        return await SaveAsync(userId, file, fileName, contentType, taskId: null, inline: true);
    }

    public async Task<AttachmentFile> GetFileAsync(int userId, int id)
    {
        var attachment = await _db.AttachmentsOf(userId).FirstOrDefaultAsync(a => a.Id == id)
            ?? throw new NotFoundException("Anexo não encontrado.");

        return new AttachmentFile(attachment.FileName, attachment.ContentType, attachment.Data);
    }

    public async Task DeleteAsync(int userId, int id)
    {
        var deleted = await _db.AttachmentsOf(userId).Where(a => a.Id == id).ExecuteDeleteAsync();
        if (deleted == 0) throw new NotFoundException("Anexo não encontrado.");

        _logger.LogInformation("Anexo {AttachmentId} excluído pelo usuário {UserId}", id, userId);
    }

    // ---------- ajudantes ----------

    private async Task EnsureTaskExistsAsync(int userId, int taskId)
    {
        if (!await _db.TasksOf(userId).AnyAsync(t => t.Id == taskId))
            throw new NotFoundException("Task não encontrada.");
    }

    // (string, string): devolve dois valores de uma vez (uma "tupla")
    private static (string FileName, string ContentType) Validate(IFormFile file)
    {
        if (AttachmentRules.Validate(file.FileName, file.Length, out var fileName, out var contentType) is { } error)
            throw new BadRequestException(error);

        return (fileName, contentType);
    }

    private async Task<AttachmentResponse> SaveAsync(
        int userId, IFormFile file, string fileName, string contentType, int? taskId, bool inline)
    {
        using var stream = new MemoryStream();
        await file.CopyToAsync(stream);

        var attachment = new TaskAttachment
        {
            OwnerId = userId,
            TaskId = taskId,
            Inline = inline,
            FileName = fileName,
            ContentType = contentType,
            Size = file.Length,
            Data = stream.ToArray(),
        };

        _db.Attachments.Add(attachment);
        await _db.SaveChangesAsync();

        _logger.LogInformation(
            "Anexo {AttachmentId} enviado ({Size} bytes, {ContentType})",
            attachment.Id, attachment.Size, attachment.ContentType);

        return AttachmentResponse.From(attachment);
    }
}
