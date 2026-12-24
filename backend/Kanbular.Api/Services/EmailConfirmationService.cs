using Kanbular.Api.Auth;
using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Confirma que o e-mail é da pessoa, com um código de 6 números. Quem não confirmou usa o
// site normalmente, menos o que chega a outras pessoas (ver ConfirmedEmailOnlyAttribute).
//
// Código, e não link: qualquer um cria conta com o e-mail dos outros. Se a dona do e-mail
// abrisse um link, confirmaria a conta com a senha do estranho; o código só serve pra
// quem está logado na conta.
public class EmailConfirmationService
{
    private readonly AppDbContext _db;
    private readonly EmailCodes _codes;
    private readonly EmailSender _email;
    private readonly IHostEnvironment _environment;
    private readonly ILogger<EmailConfirmationService> _logger;

    public EmailConfirmationService(
        AppDbContext db,
        EmailCodes codes,
        EmailSender email,
        IHostEnvironment environment,
        ILogger<EmailConfirmationService> logger)
    {
        _db = db;
        _codes = codes;
        _email = email;
        _environment = environment;
        _logger = logger;
    }

    public async Task<bool> IsPendingAsync(int userId) =>
        _email.Enabled && await _db.Users.AnyAsync(u => u.Id == userId && u.EmailConfirmedAt == null);

    // Manda o código. Se acabou de sair um, não manda outro: só diz quanto falta.
    public async Task<EmailCodeResponse> SendCodeAsync(int userId)
    {
        var user = await FindUserAsync(userId);
        if (user.EmailConfirmedAt is not null) return new EmailCodeResponse(0);

        var (code, wait) = _codes.Create(user.Id, user.Email);
        if (code is not null && !await SendAsync(user.Email, code))
        {
            // no seu computador o Resend só entrega pra você: o código sai no terminal
            if (_environment.IsDevelopment())
            {
                _logger.LogWarning("O e-mail não saiu. Código da conta {UserId}: {Code}", user.Id, code);
            }
            else
            {
                _codes.Cancel(user.Id, user.Email, code);
                throw new BadRequestException(T("Não deu para enviar o e-mail agora. Tente de novo mais tarde."));
            }
        }

        return new EmailCodeResponse((int)Math.Ceiling(wait.TotalSeconds));
    }

    public async Task<UserResponse> ConfirmAsync(int userId, string? code)
    {
        var user = await FindUserAsync(userId);
        if (user.EmailConfirmedAt is null)
        {
            _codes.Use(user.Id, user.Email, code);

            // o e-mail na condição: se ele foi trocado neste instante, o novo não foi provado
            var confirmed = await _db.Users
                .Where(u => u.Id == userId && u.Email == user.Email)
                .ExecuteUpdateAsync(s => s.SetProperty(u => u.EmailConfirmedAt, DateTime.UtcNow));
            if (confirmed == 0) throw new BadRequestException(T("Esse código não vale mais. Peça outro."));

            await _db.Entry(user).ReloadAsync();
            _logger.LogInformation("E-mail da conta {UserId} confirmado com o código", user.Id);
        }

        return UserResponse.From(user, confirmEmail: false);
    }

    // Sem o nome da pessoa de propósito: quem cria a conta escolhe o nome, e ele viraria um
    // jeito de mandar recado pra caixa de um desconhecido.
    private Task<bool> SendAsync(string to, string code)
    {
        var minutes = (int)EmailCodes.Lifetime.TotalMinutes;
        var title = T("Confirme o seu e-mail");
        var intro = T("Digite este código no Kanbular:");
        var validity = T($"Ele vale por {minutes} minutos. Não passe para ninguém.");
        var ignore = T("Não foi você? Pode ignorar este e-mail.");

        // estilos na própria tag: os programas de e-mail ignoram o resto
        var html = $"""
            <div style="background:#f4f4f7;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#1f2030">
              <div style="max-width:440px;margin:0 auto;background:#ffffff;border:1px solid #e3e3ea;border-radius:14px;padding:32px;text-align:center">
                <h1 style="margin:0 0 8px;font-size:22px">{title}</h1>
                <p style="margin:0;font-size:15px">{intro}</p>
                <p style="margin:24px 0;padding:16px;background:#f4f4f7;border-radius:10px;font-size:32px;font-weight:bold;letter-spacing:8px">{code}</p>
                <p style="margin:0 0 8px;font-size:14px">{validity}</p>
                <p style="margin:0;font-size:13px;color:#5f6072">{ignore}</p>
              </div>
            </div>
            """;

        return _email.SendAsync(
            to, T($"{code} é o seu código do Kanbular"), $"{intro}\n\n{code}\n\n{validity}\n{ignore}", html);
    }

    private async Task<User> FindUserAsync(int userId) =>
        await _db.Users.FindAsync(userId) ?? throw new UnauthorizedException(T("A conta não existe mais."));
}
