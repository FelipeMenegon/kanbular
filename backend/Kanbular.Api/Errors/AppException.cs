namespace Kanbular.Api.Errors;

// Erro "esperado": o pedido não pode ser atendido por um motivo que a pessoa
// precisa saber (projeto não existe, nome vazio...). O service lança o erro
// com "throw" e para ali mesmo; o GlobalExceptionHandler pega e transforma na
// resposta HTTP certa. Assim nenhum controller precisa de if/return de erro.
//
// "abstract": ninguém cria um AppException direto, só os tipos abaixo.
public abstract class AppException : Exception
{
    // o código HTTP da resposta (400, 401, 404, 409)
    public int StatusCode { get; }

    // código curto pro front reconhecer o erro sem ler o texto (ex.: "captcha")
    public string? Code { get; }

    protected AppException(string message, int statusCode, string? code = null) : base(message)
    {
        StatusCode = statusCode;
        Code = code;
    }
}

// 400: o pedido veio com algo errado (nome vazio, cor inválida...)
public class BadRequestException : AppException
{
    public BadRequestException(string message, string? code = null)
        : base(message, StatusCodes.Status400BadRequest, code)
    {
    }
}

// 401: não sabemos quem é a pessoa (senha errada, sessão que não vale mais)
public class UnauthorizedException : AppException
{
    public UnauthorizedException(string message)
        : base(message, StatusCodes.Status401Unauthorized)
    {
    }
}

// 403: a pessoa participa do projeto, mas não pode fazer isso (coluna bloqueada,
// ação só do dono...). Quem nem participa recebe 404, pra não saber que existe.
public class ForbiddenException : AppException
{
    public ForbiddenException(string message)
        : base(message, StatusCodes.Status403Forbidden)
    {
    }
}

// 404: não existe, ou é de outra pessoa (pra ela, é como se não existisse)
public class NotFoundException : AppException
{
    public NotFoundException(string message)
        : base(message, StatusCodes.Status404NotFound)
    {
    }
}

// 429: tentativas demais em pouco tempo
public class TooManyRequestsException : AppException
{
    public TooManyRequestsException(string message)
        : base(message, StatusCodes.Status429TooManyRequests)
    {
    }
}

// 409: conflito com o que já existe (e-mail já cadastrado)
public class ConflictException : AppException
{
    public ConflictException(string message)
        : base(message, StatusCodes.Status409Conflict)
    {
    }
}
