using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Realtime;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Anexos das tasks e imagens coladas na descrição.
// IFormFile é o arquivo que veio no upload (multipart), já pronto pra ler.
public class AttachmentService
{
    private const string TaskNotFound = "Task não encontrada.";

    private readonly AppDbContext _db;
    private readonly IBoardNotifier _notifier;
    private readonly ActivityService _activities;
    private readonly ILogger<AttachmentService> _logger;

    public AttachmentService(
        AppDbContext db, IBoardNotifier notifier, ActivityService activities, ILogger<AttachmentService> logger)
    {
        _db = db;
        _notifier = notifier;
        _activities = activities;
        _logger = logger;
    }

    // só a lista de anexos; as imagens da descrição aparecem no próprio texto
    public async Task<List<AttachmentResponse>> GetForTaskAsync(int userId, int taskId)
    {
        if (!await _db.VisibleTasks(userId).AnyAsync(t => t.Id == taskId))
            throw new NotFoundException(TaskNotFound);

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
        var (task, access) = await FindEditableTaskAsync(userId, taskId);

        var (fileName, contentType) = Validate(file);

        var count = await _db.Attachments.CountAsync(a => a.TaskId == taskId && !a.Inline);
        if (count >= AttachmentRules.MaxFilesPerTask)
            throw new BadRequestException($"Limite de {AttachmentRules.MaxFilesPerTask} anexos por tarefa.");

        var activity = await _activities.RecordAsync(access, ActivityTypes.Attached, task);
        var saved = await SaveAsync(userId, file, fileName, contentType, taskId, inline: false);

        _notifier.AttachmentsChanged(access.ProjectId, taskId);
        await _activities.PublishAsync(access, activity);
        return saved;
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
        var attachment = await _db.VisibleAttachments(userId).AsNoTracking().FirstOrDefaultAsync(a => a.Id == id)
            ?? throw new NotFoundException("Anexo não encontrado.");

        return new AttachmentFile(attachment.FileName, attachment.ContentType, attachment.Data);
    }

    public async Task DeleteAsync(int userId, int id)
    {
        // sem os bytes: só pra saber de que task é
        var attachment = await _db.VisibleAttachments(userId)
            .Where(a => a.Id == id)
            .Select(a => new { a.TaskId })
            .FirstOrDefaultAsync()
            ?? throw new NotFoundException("Anexo não encontrado.");

        // quem só visualiza a coluna vê o anexo, mas não apaga
        ProjectAccess? access = null;
        if (attachment.TaskId is { } taskId) (_, access) = await FindEditableTaskAsync(userId, taskId);

        await _db.Attachments.Where(a => a.Id == id).ExecuteDeleteAsync();
        if (access is not null) _notifier.AttachmentsChanged(access.ProjectId, attachment.TaskId!.Value);

        _logger.LogInformation("Anexo {AttachmentId} excluído pelo usuário {UserId}", id, userId);
    }

    // ---------- ajudantes ----------

    // a task e o acesso, se a pessoa puder mexer na coluna em que ela está
    private async Task<(TaskItem Task, ProjectAccess Access)> FindEditableTaskAsync(int userId, int taskId)
    {
        var task = await _db.Tasks.AsNoTracking().FirstOrDefaultAsync(t => t.Id == taskId)
            ?? throw new NotFoundException(TaskNotFound);

        var access = await _db.GetAccessAsync(userId, task.ProjectId, TaskNotFound);
        access.EnsureCanEdit(task.Status);
        return (task, access);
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
