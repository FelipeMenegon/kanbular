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
    private static string TaskNotFound => T("Task não encontrada.");

    private readonly AppDbContext _db;
    private readonly IBoardNotifier _notifier;
    private readonly ActivityService _activities;
    private readonly ContentModerator _moderator;
    private readonly ILogger<AttachmentService> _logger;

    public AttachmentService(
        AppDbContext db, IBoardNotifier notifier, ActivityService activities, ContentModerator moderator,
        ILogger<AttachmentService> logger)
    {
        _db = db;
        _notifier = notifier;
        _activities = activities;
        _moderator = moderator;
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
        // quem não pode anexar aqui para antes: a imagem dela nem vai pra OpenAI
        await FindEditableTaskAsync(userId, taskId);

        // lê e confere o arquivo antes de travar o quadro: um envio lento não segura os outros
        var attachment = await ReadAsync(userId, file);
        await EnsureAllowedAsync(attachment);
        attachment.TaskId = taskId;

        // com o quadro travado, os envios entram um de cada vez: 20 juntos não furam o limite
        await using var write = await _db.BeginTaskWriteAsync(userId, taskId, TaskNotFound);
        var task = await _db.Tasks.AsNoTracking().FirstOrDefaultAsync(t => t.Id == taskId)
            ?? throw new NotFoundException(TaskNotFound);
        write.Access.EnsureCanEdit(task.Status);

        var count = await _db.Attachments.CountAsync(a => a.TaskId == taskId && !a.Inline);
        if (count >= AttachmentRules.MaxFilesPerTask)
            throw new BadRequestException(T($"Limite de {AttachmentRules.MaxFilesPerTask} anexos por tarefa."));
        await EnsureRoomAsync(userId, attachment.Size);

        _db.Attachments.Add(attachment);
        var activity = await _activities.RecordAsync(write.Access, ActivityTypes.Attached, task);
        await write.CommitAsync();
        LogSaved(attachment);

        // Um aviso vazio, só com a versão nova: sem ele, quem está no quadro acharia
        // que perdeu uma mudança e buscaria tudo de novo
        _notifier.BoardChanged(BoardEvent.Of(write.Access.ProjectId, write.Version));
        _notifier.AttachmentsChanged(write.Access.ProjectId, taskId);
        await _activities.PublishAsync(write.Access, activity);
        return AttachmentResponse.From(attachment);
    }

    // Imagem colada na descrição. Sobe na hora do Ctrl+V, ainda sem task: é ligada
    // à task quando a descrição com o [[img:ID]] é salva (TaskService -> InlineImages.SyncAsync).
    public async Task<AttachmentResponse> UploadInlineAsync(int userId, IFormFile file)
    {
        var attachment = await ReadAsync(userId, file);
        if (!AttachmentRules.IsImage(attachment.ContentType))
            throw new BadRequestException(T("Só imagens podem ir na descrição."));
        await EnsureAllowedAsync(attachment);
        attachment.Inline = true;

        await InlineImages.DeleteAbandonedAsync(_db);

        await using var transaction = await _db.Database.BeginTransactionAsync();
        await EnsureRoomAsync(userId, attachment.Size);
        _db.Attachments.Add(attachment);
        await _db.SaveChangesAsync();
        await transaction.CommitAsync();

        LogSaved(attachment);
        return AttachmentResponse.From(attachment);
    }

    // a pessoa ainda pode ver este anexo? (sem buscar os bytes)
    public async Task EnsureVisibleAsync(int userId, int id)
    {
        if (!await _db.VisibleAttachments(userId).AnyAsync(a => a.Id == id))
            throw new NotFoundException(T("Anexo não encontrado."));
    }

    public async Task<AttachmentFile> GetFileAsync(int userId, int id)
    {
        var attachment = await _db.VisibleAttachments(userId).AsNoTracking().FirstOrDefaultAsync(a => a.Id == id)
            ?? throw new NotFoundException(T("Anexo não encontrado."));

        return new AttachmentFile(attachment.FileName, attachment.ContentType, attachment.Data);
    }

    public async Task DeleteAsync(int userId, int id)
    {
        // sem os bytes: só pra saber de que task é
        var attachment = await _db.VisibleAttachments(userId)
            .Where(a => a.Id == id)
            .Select(a => new { a.TaskId })
            .FirstOrDefaultAsync()
            ?? throw new NotFoundException(T("Anexo não encontrado."));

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

    // confere o arquivo e traz pra memória
    private static async Task<TaskAttachment> ReadAsync(int userId, IFormFile file)
    {
        if (AttachmentRules.Validate(file.FileName, file.Length, out var fileName, out var contentType) is { } error)
            throw new BadRequestException(error);

        using var stream = new MemoryStream((int)file.Length);
        await file.CopyToAsync(stream);
        var data = stream.ToArray();
        if (!AttachmentRules.MatchesContent(contentType, data))
            throw new BadRequestException(T($"O conteúdo deste arquivo não é {Path.GetExtension(fileName).ToLowerInvariant()}."));

        return new TaskAttachment
        {
            OwnerId = userId,
            FileName = fileName,
            ContentType = contentType,
            Size = data.Length,
            Data = data,
        };
    }

    // só imagem: a OpenAI não abre PDF nem Word
    private Task EnsureAllowedAsync(TaskAttachment attachment) => AttachmentRules.IsImage(attachment.ContentType)
        ? _moderator.EnsureImageAllowedAsync(attachment.Data, attachment.ContentType)
        : Task.CompletedTask;

    // cabe no espaço da pessoa? Precisa de uma transação aberta (ver PersonLock)
    private async Task EnsureRoomAsync(int userId, long size)
    {
        await _db.LockPersonAsync(userId);
        var used = await _db.Attachments.Where(a => a.OwnerId == userId).SumAsync(a => a.Size);
        if (used + size > AttachmentRules.MaxStoragePerPerson)
            throw new BadRequestException(
                T($"Você já usou os {AttachmentRules.MaxStoragePerPerson / 1024 / 1024} MB de arquivos da sua conta. Apague algum para enviar outro."));
    }

    private void LogSaved(TaskAttachment attachment) => _logger.LogInformation(
        "Anexo {AttachmentId} enviado ({Size} bytes, {ContentType})",
        attachment.Id, attachment.Size, attachment.ContentType);
}
