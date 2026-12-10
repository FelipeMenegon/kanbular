using Kanbular.Api.Data;
using Kanbular.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Net.Http.Headers;

namespace Kanbular.Api.Controllers;

// só quem está logado (tem o cookie de sessão) passa; os outros recebem 401
[Authorize]
[ApiController]
public class AttachmentsController : ControllerBase
{
    private readonly AppDbContext _db;

    public AttachmentsController(AppDbContext db)
    {
        _db = db;
    }

    // quem está logado (o id que está no crachá do cookie)
    private int UserId => User.GetUserId();

    // só o que é de quem está logado: anexo ou task de outra pessoa devolve 404
    private IQueryable<TaskItem> MyTasks => _db.TasksOf(UserId);
    private IQueryable<TaskAttachment> MyAttachments => _db.AttachmentsOf(UserId);

    // GET /api/tasks/5/attachments
    [HttpGet("api/tasks/{taskId}/attachments")]
    public async Task<ActionResult<List<AttachmentResponse>>> GetForTask(int taskId)
    {
        if (!await MyTasks.AnyAsync(t => t.Id == taskId)) return NotFound();

        // só a lista de anexos; as imagens da descrição aparecem no próprio texto
        return await _db.Attachments
            .Where(a => a.TaskId == taskId && !a.Inline)
            .OrderBy(a => a.Id)
            .Select(a => new AttachmentResponse(a.Id, a.TaskId, a.FileName, a.ContentType, a.Size, a.CreatedAt))
            .ToListAsync();
    }

    // POST /api/tasks/5/attachments (multipart, campo "file", um arquivo por requisição)
    [HttpPost("api/tasks/{taskId}/attachments")]
    [RequestSizeLimit(AttachmentRules.MaxFileSize + 64 * 1024)] // + folga do multipart
    [RequestFormLimits(MultipartBodyLengthLimit = AttachmentRules.MaxFileSize + 64 * 1024)]
    public async Task<ActionResult<AttachmentResponse>> Upload(int taskId, IFormFile file)
    {
        if (!await MyTasks.AnyAsync(t => t.Id == taskId)) return NotFound();

        if (Validate(file, out var fileName, out var contentType) is { } error) return BadRequest(error);

        var count = await _db.Attachments.CountAsync(a => a.TaskId == taskId && !a.Inline);
        if (count >= AttachmentRules.MaxFilesPerTask)
            return BadRequest($"Limite de {AttachmentRules.MaxFilesPerTask} anexos por tarefa.");

        return await Save(file, fileName, contentType, taskId, inline: false);
    }

    // POST /api/attachments/inline (imagem colada na descrição)
    // Sobe na hora do Ctrl+V, ainda sem task: é ligada à task quando a descrição
    // com o [[img:ID]] é salva (TasksController -> InlineImages.SyncAsync).
    [HttpPost("api/attachments/inline")]
    [RequestSizeLimit(AttachmentRules.MaxFileSize + 64 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = AttachmentRules.MaxFileSize + 64 * 1024)]
    public async Task<ActionResult<AttachmentResponse>> UploadInline(IFormFile file)
    {
        if (Validate(file, out var fileName, out var contentType) is { } error) return BadRequest(error);
        if (!AttachmentRules.IsImage(contentType)) return BadRequest("Só imagens podem ir na descrição.");

        await InlineImages.DeleteAbandonedAsync(_db);

        return await Save(file, fileName, contentType, taskId: null, inline: true);
    }

    private static string? Validate(IFormFile file, out string fileName, out string contentType)
    {
        fileName = Path.GetFileName(file.FileName);
        contentType = "";

        if (file.Length == 0) return "Arquivo vazio.";
        if (file.Length > AttachmentRules.MaxFileSize)
            return $"O arquivo passa de {AttachmentRules.MaxFileSize / 1024 / 1024} MB.";
        if (!AttachmentRules.AllowedTypes.TryGetValue(Path.GetExtension(fileName), out var type))
            return "Tipo de arquivo não permitido.";

        contentType = type;
        return null;
    }

    private async Task<AttachmentResponse> Save(IFormFile file, string fileName, string contentType, int? taskId, bool inline)
    {
        using var stream = new MemoryStream();
        await file.CopyToAsync(stream);

        var attachment = new TaskAttachment
        {
            OwnerId = UserId,
            TaskId = taskId,
            Inline = inline,
            FileName = fileName,
            ContentType = contentType,
            Size = file.Length,
            Data = stream.ToArray(),
        };

        _db.Attachments.Add(attachment);
        await _db.SaveChangesAsync();

        return AttachmentResponse.From(attachment);
    }

    // GET /api/attachments/7 (imagem e pdf abrem no navegador; o resto baixa)
    // ?download=true força o download
    [HttpGet("api/attachments/{id}")]
    public async Task<IActionResult> Download(int id, bool download = false)
    {
        var attachment = await MyAttachments.FirstOrDefaultAsync(a => a.Id == id);
        if (attachment is null) return NotFound();

        Response.Headers.XContentTypeOptions = "nosniff";

        if (!download && AttachmentRules.OpensInline(attachment.ContentType))
        {
            // SetHttpFileName inclui o filename* em UTF-8 (nomes com acento)
            var disposition = new ContentDispositionHeaderValue("inline");
            disposition.SetHttpFileName(attachment.FileName);
            Response.Headers.ContentDisposition = disposition.ToString();
            return File(attachment.Data, attachment.ContentType);
        }

        return File(attachment.Data, attachment.ContentType, attachment.FileName);
    }

    // DELETE /api/attachments/7
    [HttpDelete("api/attachments/{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var deleted = await MyAttachments.Where(a => a.Id == id).ExecuteDeleteAsync();
        return deleted == 0 ? NotFound() : NoContent();
    }
}
