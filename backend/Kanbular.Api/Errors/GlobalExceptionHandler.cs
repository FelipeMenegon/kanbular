using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Errors;

// O único lugar que transforma erro em resposta HTTP.
//
// Qualquer exceção que escapar de um controller ou service chega aqui (o
// app.UseExceptionHandler() do Program.cs liga isso). A resposta sai sempre
// no mesmo formato, o ProblemDetails, um padrão da web (RFC 9457):
//   { "status": 404, "title": "Not Found", "detail": "Projeto não encontrado.", ... }
// O front lê a mensagem no campo "detail".
public class GlobalExceptionHandler : IExceptionHandler
{
    private static string UnexpectedMessage => T("Algo deu errado no servidor. Tente de novo.");

    private readonly IProblemDetailsService _problemDetails;
    private readonly ILogger<GlobalExceptionHandler> _logger;

    public GlobalExceptionHandler(IProblemDetailsService problemDetails, ILogger<GlobalExceptionHandler> logger)
    {
        _problemDetails = problemDetails;
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        int status;
        string detail;
        string? code = null;

        if (exception is AppException appException)
        {
            // erro esperado: a mensagem foi escrita pra pessoa, pode ir na resposta
            status = appException.StatusCode;
            detail = appException.Message;
            code = appException.Code;

            _logger.LogInformation(
                "Pedido recusado com {StatusCode} em {Method} {Path}: {Detail}",
                status, httpContext.Request.Method, httpContext.Request.Path, detail);
        }
        else if (exception is BadHttpRequestException badRequest)
        {
            // o ASP.NET recusou antes de chegar no controller (corpo grande demais...)
            status = badRequest.StatusCode;
            detail = status == StatusCodes.Status413PayloadTooLarge
                ? T("O que você enviou é grande demais.")
                : T("Pedido inválido.");
        }
        else if (exception is DbUpdateConcurrencyException)
        {
            // a linha sumiu entre ler e gravar: outra pessoa (ou outro clique) chegou antes
            status = StatusCodes.Status409Conflict;
            detail = T("Isso acabou de mudar em outro lugar. Atualize a página e tente de novo.");
        }
        else
        {
            // erro inesperado (bug, banco fora do ar...): o detalhe técnico vai só
            // pro log. Na resposta, uma mensagem genérica, pra não mostrar pra
            // ninguém como o servidor funciona por dentro.
            status = StatusCodes.Status500InternalServerError;
            detail = UnexpectedMessage;

            _logger.LogError(
                exception,
                "Erro inesperado em {Method} {Path}",
                httpContext.Request.Method, httpContext.Request.Path);
        }

        var problem = new ProblemDetails { Status = status, Detail = detail };
        if (code is not null) problem.Extensions["error"] = code;

        httpContext.Response.StatusCode = status;

        return await _problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            ProblemDetails = problem,
            Exception = exception,
        });
    }
}
