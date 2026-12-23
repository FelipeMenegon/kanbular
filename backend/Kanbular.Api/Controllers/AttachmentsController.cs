using Kanbular.Api.Auth;
using Kanbular.Api.Dtos;
using Kanbular.Api.Rules;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Net.Http.Headers;

namespace Kanbular.Api.Controllers;

// Só cuida do HTTP (limites de tamanho do upload, cabeçalhos do download);
// as regras dos anexos estão no AttachmentService.
// [Authorize]: só quem está logado (tem o cookie de sessão) passa; os outros recebem 401
[Authorize]
[ApiController]
public class AttachmentsController : ControllerBase
{
    // tamanho máximo do corpo do upload: o arquivo + uma folga pro envelope do multipart
    private const long MaxUploadBody = AttachmentRules.MaxFileSize + 64 * 1024;

    private readonly AttachmentService _attachments;

    public AttachmentsController(AttachmentService attachments)
    {
        _attachments = attachments;
    }

    // quem está logado (o id que está no crachá do cookie)
    private int UserId => User.GetUserId();

    // GET /api/tasks/5/attachments
    [HttpGet("api/tasks/{taskId}/attachments")]
    public async Task<List<AttachmentResponse>> GetForTask(int taskId)
    {
        return await _attachments.GetForTaskAsync(UserId, taskId);
    }

    // POST /api/tasks/5/attachments (multipart, campo "file", um arquivo por requisição)
    [HttpPost("api/tasks/{taskId}/attachments")]
    [RequestSizeLimit(MaxUploadBody)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxUploadBody)]
    public async Task<AttachmentResponse> Upload(int taskId, IFormFile file)
    {
        return await _attachments.UploadAsync(UserId, taskId, file);
    }

    // POST /api/attachments/inline (imagem colada na descrição)
    [HttpPost("api/attachments/inline")]
    [RequestSizeLimit(MaxUploadBody)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxUploadBody)]
    public async Task<AttachmentResponse> UploadInline(IFormFile file)
    {
        return await _attachments.UploadInlineAsync(UserId, file);
    }

    // GET /api/attachments/7 (imagem e pdf abrem no navegador; o resto baixa)
    // ?download=true força o download
    [HttpGet("api/attachments/{id}")]
    [EnableRateLimiting(AttachmentRules.RateLimitPolicy)]
    public async Task<IActionResult> Download(int id, bool download = false)
    {
        // O arquivo de um id nunca muda, então o navegador guarda. Mas ele pergunta
        // antes de usar (no-cache): quem perdeu o acesso não vê mais, e quem ainda
        // tem recebe só um "não mudou" (304), sem baixar de novo.
        var etag = $"\"{id}\"";
        Response.Headers.CacheControl = "private, no-cache";
        Response.Headers.ETag = etag;
        if (Request.Headers.IfNoneMatch == etag)
        {
            await _attachments.EnsureVisibleAsync(UserId, id);
            return StatusCode(StatusCodes.Status304NotModified);
        }

        var file = await _attachments.GetFileAsync(UserId, id);

        Response.Headers.XContentTypeOptions = "nosniff";

        if (!download && AttachmentRules.OpensInline(file.ContentType))
        {
            // SetHttpFileName inclui o filename* em UTF-8 (nomes com acento)
            var disposition = new ContentDispositionHeaderValue("inline");
            disposition.SetHttpFileName(file.FileName);
            Response.Headers.ContentDisposition = disposition.ToString();
            return File(file.Data, file.ContentType);
        }

        return File(file.Data, file.ContentType, file.FileName);
    }

    // DELETE /api/attachments/7
    [HttpDelete("api/attachments/{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        await _attachments.DeleteAsync(UserId, id);
        return NoContent();
    }
}
