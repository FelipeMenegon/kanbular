using System.Linq.Expressions;
using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Rules;
using Kanbular.Api.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Admin;

// O que o painel faz com as contas, os projetos e o Marketplace. Ele nunca devolve
// senha (nem o hash) e não mostra o conteúdo dos quadros, só os números. Templates e
// comentários aparecem porque já são públicos, e é preciso ler pra moderar.
public class AdminService
{
    public const int PageSize = 50;
    private const int LogSize = 200;

    private readonly AppDbContext _db;
    private readonly AuthService _auth;
    private readonly SessionService _sessions;
    private readonly ProjectService _projects;
    private readonly IPasswordHasher<User> _hasher;
    private readonly string _ip;

    public AdminService(
        AppDbContext db,
        AuthService auth,
        SessionService sessions,
        ProjectService projects,
        IPasswordHasher<User> hasher,
        IHttpContextAccessor http)
    {
        _db = db;
        _auth = auth;
        _sessions = sessions;
        _projects = projects;
        _hasher = hasher;

        var ip = http.HttpContext?.Connection.RemoteIpAddress?.ToString() ?? "";
        _ip = ip.Length > AdminLog.IpMaxLength ? ip[..AdminLog.IpMaxLength] : ip;
    }

    public async Task<PanelSummary> SummaryAsync()
    {
        var week = DateTime.UtcNow.AddDays(-7);
        return new PanelSummary(
            await _db.Users.CountAsync(),
            await _db.Users.CountAsync(u => u.CreatedAt >= week),
            await _db.Sessions.Where(s => s.LastSeenAt >= week).Select(s => s.UserId).Distinct().CountAsync(),
            await _db.Users.CountAsync(u => u.BlockedAt != null),
            await _db.Projects.CountAsync(),
            await _db.Tasks.CountAsync(),
            await _db.TemplateReports.CountAsync());
    }

    // ---------- contas ----------

    public async Task<PanelPage<PanelUser>> UsersAsync(string? search, int page)
    {
        var (term, id) = ParseSearch(search);
        Expression<Func<User, bool>> match =
            u => term == "" || u.Id == id || u.Name.ToLower().Contains(term) || u.Email.Contains(term);

        var users = await _db.Users
            .Where(match)
            .OrderByDescending(u => u.Id)
            .Skip(Offset(page))
            .Take(PageSize)
            .Select(u => new PanelUser(
                u.Id, u.Name, u.Email, AvatarResponse.From(u.Name, u.AvatarColor, u.PhotoId), u.CreatedAt,
                _db.Sessions.Where(s => s.UserId == u.Id).Max(s => (DateTime?)s.LastSeenAt),
                u.BlockedAt != null,
                u.PasswordHash != "",
                _db.Projects.Count(p => p.OwnerId == u.Id),
                _db.Sessions.Count(s => s.UserId == u.Id),
                u.Id == AdminPanel.OwnerId))
            .ToListAsync();

        return new PanelPage<PanelUser>(users, await _db.Users.CountAsync(match));
    }

    public async Task UpdateUserAsync(int id, PanelUpdateUserRequest request)
    {
        if ((AuthRules.ValidateName(request.Name) ?? AuthRules.ValidateEmail(request.Email)) is { } error)
            throw new BadRequestException(error);

        var user = await FindUserAsync(id);
        var email = AuthRules.NormalizeEmail(request.Email!);
        var emailChanged = email != user.Email;

        if (emailChanged && await _db.Users.AnyAsync(u => u.Email == email))
            throw new ConflictException(T("Esse email já está cadastrado"));

        user.Name = request.Name!.Trim();
        user.Email = email;
        if (emailChanged) user.EmailConfirmedAt = null; // o novo ainda não foi provado
        await SaveAsync(emailChanged ? $"Trocou o e-mail da conta #{id}" : $"Editou a conta #{id}");

        if (emailChanged) await _sessions.EndAllAsync(id);
    }

    // sorteia uma senha nova e tira a pessoa de todos os lugares
    public async Task<PanelNewPassword> ResetPasswordAsync(int id)
    {
        var user = await FindUserAsync(id);
        var password = Secrets.NewUserPassword();

        user.PasswordHash = _hasher.HashPassword(user, password);
        await SaveAsync($"Trocou a senha da conta #{id}");
        await _sessions.EndAllAsync(id);

        return new PanelNewPassword(password);
    }

    public async Task SetBlockedAsync(int id, bool blocked)
    {
        var user = await FindUserAsync(id);
        user.BlockedAt = blocked ? user.BlockedAt ?? DateTime.UtcNow : null;
        await SaveAsync(blocked ? $"Bloqueou a conta #{id}" : $"Desbloqueou a conta #{id}");

        if (blocked) await _sessions.EndAllAsync(id);
    }

    public async Task EndSessionsAsync(int id)
    {
        await FindUserAsync(id);
        await _sessions.EndAllAsync(id);
        await LogAsync($"Desconectou a conta #{id}");
    }

    public async Task RemovePhotoAsync(int id)
    {
        var user = await FindUserAsync(id);
        if (user.PhotoId is null) throw new NotFoundException(T("Esta conta não tem foto."));

        await _auth.RemovePhotoAsync(user);
        await LogAsync($"Removeu a foto da conta #{id}");
    }

    public async Task DeleteUserAsync(int id)
    {
        await _auth.RemoveAccountAsync(await FindUserAsync(id));
        await LogAsync($"Excluiu a conta #{id}");
    }

    // ---------- projetos ----------

    public async Task<PanelPage<PanelProject>> ProjectsAsync(string? search, int page)
    {
        var (term, id) = ParseSearch(search);
        var matches =
            from project in _db.Projects
            join owner in _db.Users on project.OwnerId equals owner.Id
            where term == "" || project.Id == id
                || project.Name.ToLower().Contains(term)
                || owner.Name.ToLower().Contains(term)
                || owner.Email.Contains(term)
            orderby project.Id descending
            select new PanelProject(
                project.Id, project.Name, project.IsMain, project.CreatedAt,
                owner.Id, owner.Name, owner.Email,
                _db.Tasks.Count(t => t.ProjectId == project.Id),
                _db.ProjectMembers.Count(m => m.ProjectId == project.Id));

        return new PanelPage<PanelProject>(
            await matches.Skip(Offset(page)).Take(PageSize).ToListAsync(),
            await matches.CountAsync());
    }

    // como se o dono tivesse excluído: avisa quem participa e respeita as mesmas
    // regras (o projeto principal não sai)
    public async Task DeleteProjectAsync(int id)
    {
        var ownerId = await _db.Projects.Where(p => p.Id == id).Select(p => (int?)p.OwnerId).FirstOrDefaultAsync()
            ?? throw new NotFoundException(T("Projeto não encontrado."));

        await _projects.DeleteAsync(ownerId, id);
        await LogAsync($"Excluiu o projeto #{id} (da conta #{ownerId})");
    }

    // ---------- Marketplace ----------

    public async Task<PanelPage<PanelTemplate>> TemplatesAsync(string? search, int page)
    {
        var (term, id) = ParseSearch(search);
        var normalized = TemplateRules.Normalize(term);
        var matches =
            from template in _db.Templates
            // os oficiais não têm dono, então ficam de fora: quem manda neles é o código
            join owner in _db.Users on template.OwnerId equals owner.Id
            where term == "" || template.Id == id
                || template.SearchText.Contains(normalized)
                || owner.Name.ToLower().Contains(term)
                || owner.Email.Contains(term)
            orderby template.Id descending
            select new PanelTemplate(
                template.Id, template.Title, template.Summary, template.CreatedAt,
                owner.Name, owner.Email,
                _db.TemplateUses.Count(u => u.TemplateId == template.Id),
                _db.TemplateLikes.Count(l => l.TemplateId == template.Id),
                _db.TemplateComments.Count(c => c.TemplateId == template.Id));

        return new PanelPage<PanelTemplate>(
            await matches.Skip(Offset(page)).Take(PageSize).ToListAsync(),
            await matches.CountAsync());
    }

    public async Task DeleteTemplateAsync(int id)
    {
        // oficial, não: ele voltaria sozinho quando a API subisse de novo
        var template = await _db.Templates.FirstOrDefaultAsync(t => t.Id == id && t.OwnerId != null)
            ?? throw new NotFoundException(T("Template não encontrado."));
        _db.Templates.Remove(template);
        await SaveAsync($"Excluiu o template #{id} (da conta #{template.OwnerId})");
    }

    public async Task<PanelPage<PanelComment>> CommentsAsync(string? search, int page)
    {
        var (term, id) = ParseSearch(search);
        var matches =
            from comment in _db.TemplateComments
            join author in _db.Users on comment.AuthorId equals author.Id
            join template in _db.Templates on comment.TemplateId equals template.Id
            where term == "" || comment.Id == id
                || comment.Text.ToLower().Contains(term)
                || author.Name.ToLower().Contains(term)
                || author.Email.Contains(term)
            orderby comment.Id descending
            select new PanelComment(
                comment.Id, comment.Text, comment.CreatedAt, author.Name, author.Email, template.Id, template.Title);

        return new PanelPage<PanelComment>(
            await matches.Skip(Offset(page)).Take(PageSize).ToListAsync(),
            await matches.CountAsync());
    }

    public async Task DeleteCommentAsync(int id)
    {
        var comment = await _db.TemplateComments.FindAsync(id)
            ?? throw new NotFoundException(T("Comentário não encontrado."));
        _db.TemplateComments.Remove(comment);
        await SaveAsync($"Excluiu o comentário #{id} (da conta #{comment.AuthorId}, no template #{comment.TemplateId})");
    }

    // a mais antiga primeiro: é a que está esperando há mais tempo
    public async Task<PanelPage<PanelReport>> ReportsAsync(string? search, int page)
    {
        var (term, id) = ParseSearch(search);
        var matches =
            from report in _db.TemplateReports
            join template in _db.Templates on report.TemplateId equals template.Id
            join c in _db.TemplateComments on report.CommentId equals c.Id into comments
            from comment in comments.DefaultIfEmpty()
            join author in _db.Users on (comment == null ? template.OwnerId : comment.AuthorId) equals author.Id
            join r in _db.Users on report.ReporterId equals r.Id into reporters
            from reporter in reporters.DefaultIfEmpty()
            where term == "" || report.Id == id
                || template.Title.ToLower().Contains(term)
                || author.Name.ToLower().Contains(term)
                || author.Email.Contains(term)
            orderby report.Id
            select new PanelReport(
                report.Id, report.CreatedAt, report.Reason, report.Details,
                reporter == null ? null : reporter.Name,
                template.Id, template.Title, template.Summary,
                report.CommentId, comment == null ? null : comment.Text,
                author.Name, author.Email);

        var reports = await matches.Skip(Offset(page)).Take(PageSize).ToListAsync();
        return new PanelPage<PanelReport>(
            // o que o filtro escreveu está em português; o que uma pessoa escreveu fica como está
            reports.Select(r => r.Reason == TemplateRules.AutomaticReason
                ? r with { Details = ModerationRules.TranslateExplanation(r.Details) }
                : r).ToList(),
            await matches.CountAsync());
    }

    public async Task DismissReportAsync(int id)
    {
        var report = await _db.TemplateReports.FindAsync(id) ?? throw new NotFoundException(T("Denúncia não encontrada."));
        _db.TemplateReports.Remove(report);
        await SaveAsync($"Ignorou a denúncia #{id} (do template #{report.TemplateId})");
    }

    // ---------- registro ----------

    // gravado em português e traduzido só aqui: quem lê pode trocar de idioma depois
    public async Task<List<PanelLogEntry>> LogEntriesAsync()
    {
        var logs = await _db.AdminLogs.OrderByDescending(l => l.Id).Take(LogSize).ToListAsync();
        return logs.Select(l => new PanelLogEntry(l.Id, l.At, TranslateStored(l.Action), l.Ip)).ToList();
    }

    public Task LogAsync(string action) => SaveAsync(action);

    // ---------- ajudantes ----------

    // grava a mudança e o registro dela juntos: ou ficam os dois, ou nenhum
    private async Task SaveAsync(string action)
    {
        _db.AdminLogs.Add(new AdminLog { Action = action, Ip = _ip });
        await _db.SaveChangesAsync();
    }

    // A conta em que a mudança vai ser feita. A do dono fica de fora: um clique
    // errado trancaria ele mesmo do lado de fora do painel.
    private async Task<User> FindUserAsync(int id)
    {
        if (id == AdminPanel.OwnerId)
            throw new BadRequestException(T("Esta é a sua conta: mude ela em Configurações."));

        return await _db.Users.FindAsync(id) ?? throw new NotFoundException(T("Conta não encontrada."));
    }

    // "#12" ou "12" também acha pelo número
    private static (string Term, int Id) ParseSearch(string? search)
    {
        var term = (search ?? "").Trim().ToLowerInvariant();
        return (term, int.TryParse(term.TrimStart('#'), out var id) ? id : 0);
    }

    // a página vem da URL: Clamp evita número negativo e conta que estoura
    private static int Offset(int page) => Math.Clamp(page, 0, 100_000) * PageSize;
}
