using System.Text.Json;
using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// O Marketplace: publicar, procurar, usar, curtir e comentar templates.
// Qualquer pessoa logada vê todos; só quem publicou edita e exclui.
public class TemplateService
{
    private static string TemplateNotFound => T("Template não encontrado.");

    // quem assina os oficiais (o front mostra o logo no lugar das iniciais)
    private static readonly TemplateAuthor KanbularAuthor = new("Kanbular", AvatarResponse.From("Kanbular", "", null));

    private readonly AppDbContext _db;
    private readonly ProjectService _projects;
    private readonly ContentModerator _moderator;
    private readonly ILogger<TemplateService> _logger;

    public TemplateService(
        AppDbContext db, ProjectService projects, ContentModerator moderator, ILogger<TemplateService> logger)
    {
        _moderator = moderator;
        _db = db;
        _projects = projects;
        _logger = logger;
    }

    // conta bloqueada pelo painel some do Marketplace, com tudo que publicou. Os
    // oficiais não têm dono
    private IQueryable<Template> Visible =>
        _db.Templates.Where(t => t.OwnerId == null
            || _db.Users.Any(u => u.Id == t.OwnerId && u.BlockedAt == null));

    private IQueryable<TemplateComment> VisibleComments =>
        _db.TemplateComments.Where(c => _db.Users.Any(u => u.Id == c.AuthorId && u.BlockedAt == null));

    // ---------- ler ----------

    public async Task<TemplatePage> ListAsync(
        int userId, string? search = null, string? category = null, string? sort = null, bool mine = false, int page = 0)
    {
        var query = Visible;
        if (mine) query = query.Where(t => t.OwnerId == userId);
        if (!string.IsNullOrEmpty(category)) query = query.Where(t => t.Category == category);

        var term = TemplateRules.Normalize(search);
        if (term.Length > 0) query = query.Where(t => t.SearchText.Contains(term));

        // empate: o mais novo primeiro
        var ordered = sort switch
        {
            TemplateRules.SortNewest => query.OrderByDescending(t => t.Id),
            TemplateRules.SortLikes => query
                .OrderByDescending(t => _db.TemplateLikes.Count(l => l.TemplateId == t.Id))
                .ThenByDescending(t => t.Id),
            _ => query
                .OrderByDescending(t => _db.TemplateUses.Count(u => u.TemplateId == t.Id))
                .ThenByDescending(t => _db.TemplateLikes.Count(l => l.TemplateId == t.Id))
                .ThenByDescending(t => t.Id),
        };

        // Clamp: a página vem da URL, e um número enorme estouraria a conta
        var offset = Math.Clamp(page, 0, 100_000) * TemplateRules.PageSize;
        return new TemplatePage(
            await ToCardsAsync(userId, ordered.Skip(offset).Take(TemplateRules.PageSize)),
            await query.CountAsync());
    }

    public async Task<TemplateResponse> GetAsync(int userId, int id)
    {
        var card = (await ToCardsAsync(userId, Visible.Where(t => t.Id == id))).SingleOrDefault()
            ?? throw new NotFoundException(TemplateNotFound);

        var template = await WithBoard(_db.Templates.AsNoTracking()).FirstOrDefaultAsync(t => t.Id == id)
            ?? throw new NotFoundException(TemplateNotFound);

        Translate(template);
        return new TemplateResponse(card, template.Columns
            .OrderBy(c => c.Position)
            .Select(c => new TemplateColumnResponse(c.Key, c.Name, c.Tasks
                .OrderBy(t => t.Position)
                .Select(t => new TemplateTaskResponse(t.Title, t.Description, t.Priority))
                .ToList()))
            .ToList());
    }

    // ---------- publicar ----------

    public async Task<TemplateResponse> CreateAsync(int userId, SaveTemplateRequest request)
    {
        if (TemplateRules.Validate(request) is { } error) throw new BadRequestException(error);

        var checkedBy = await CheckAsync(T("O template"), TextsOf(request));

        var template = new Template { OwnerId = userId };
        Fill(template, request);

        await using (var transaction = await _db.Database.BeginTransactionAsync())
        {
            await _db.LockPersonAsync(userId);
            if (await _db.Templates.CountAsync(t => t.OwnerId == userId) >= TemplateRules.MaxPerPerson)
                throw new BadRequestException(T($"Você pode publicar até {TemplateRules.MaxPerPerson} templates."));
            await EnsureCanPublishTodayAsync(userId);

            _db.Templates.Add(template);
            await _db.SaveChangesAsync();
            await QueueReviewAsync(checkedBy, template.Id);
            await transaction.CommitAsync();
        }

        _logger.LogInformation("Template {TemplateId} publicado pelo usuário {UserId}", template.Id, userId);
        return await GetAsync(userId, template.Id);
    }

    // troca tudo pelo que veio; as cópias já feitas não mudam
    public async Task<TemplateResponse> UpdateAsync(int userId, int id, SaveTemplateRequest request)
    {
        var template = await WithBoard(_db.Templates).FirstOrDefaultAsync(t => t.Id == id && t.OwnerId == userId)
            ?? throw new NotFoundException(TemplateNotFound);
        if (TemplateRules.Validate(request) is { } error) throw new BadRequestException(error);
        var checkedBy = await CheckAsync(T("O template"), TextsOf(request));

        // Limpar a lista apaga as colunas antigas (e as tarefas delas) no SaveChanges,
        // na mesma transação em que as novas entram
        template.Columns.Clear();
        Fill(template, request);
        template.UpdatedAt = DateTime.UtcNow;

        // o que o filtro achou da versão anterior não vale mais
        _db.TemplateReports.RemoveRange(await _db.TemplateReports
            .Where(r => r.TemplateId == id && r.CommentId == null && r.Reason == TemplateRules.AutomaticReason)
            .ToListAsync());
        await QueueReviewAsync(checkedBy, id);
        await _db.SaveChangesAsync();

        return await GetAsync(userId, id);
    }

    public async Task DeleteAsync(int userId, int id)
    {
        var deleted = await _db.Templates.Where(t => t.Id == id && t.OwnerId == userId).ExecuteDeleteAsync();
        if (deleted == 0) throw new NotFoundException(TemplateNotFound);

        _logger.LogInformation("Template {TemplateId} excluído pelo usuário {UserId}", id, userId);
    }

    // ---------- oficiais ----------

    // Deixa os oficiais do banco iguais aos do catálogo: publica os novos, atualiza
    // os que mudaram (sem perder curtidas e comentários) e tira os que saíram de lá.
    public async Task SyncOfficialsAsync(IReadOnlyList<OfficialTemplate> catalog)
    {
        var saved = await WithBoard(_db.Templates).Where(t => t.OfficialKey != null).ToListAsync();
        _db.Templates.RemoveRange(saved.Where(t => catalog.All(o => o.Key != t.OfficialKey)));

        // De trás pra frente, um por vez: no empate a lista mostra o mais novo antes,
        // então o primeiro do catálogo precisa ser o último a entrar
        foreach (var (key, content) in Enumerable.Reverse(catalog))
        {
            if (TemplateRules.Validate(content) is { } error)
                throw new InvalidOperationException($"Template oficial \"{key}\": {error}");

            var fresh = new Template { OfficialKey = key };
            Fill(fresh, content);
            fresh.SearchText = TemplateRules.Normalize(OfficialTemplates.SearchTextOf(key, content));

            var current = saved.FirstOrDefault(t => t.OfficialKey == key);
            if (current is null)
            {
                _db.Templates.Add(fresh);
            }
            else if (ContentOf(current) != ContentOf(fresh))
            {
                current.Columns.Clear();
                Fill(current, content);
                current.UpdatedAt = DateTime.UtcNow;
            }
            if (current is not null) current.SearchText = fresh.SearchText;

            await _db.SaveChangesAsync();
        }

        // catálogo vazio: o laço nem roda, e as exclusões ainda precisam ser salvas
        await _db.SaveChangesAsync();
    }

    // Tudo que a pessoa vê, num texto só, pra saber se algo mudou. Sem a Key das
    // colunas que não são padrão: ela é sorteada de novo a cada Fill.
    private static string ContentOf(Template template) => JsonSerializer.Serialize(new
    {
        template.Title, template.Summary, template.Category, template.Color, template.Style, template.AllowNewTasks,
        Columns = template.Columns.OrderBy(c => c.Position).Select(c => new
        {
            Key = ColumnRules.Defaults.Any(d => d.Key == c.Key) ? c.Key : null,
            c.Name,
            Tasks = c.Tasks.OrderBy(t => t.Position).Select(t => new { t.Title, t.Description, t.Priority }),
        }),
    });

    // ---------- usar e curtir ----------

    // Cria a cópia em "Meus Projetos". Se o criador não deixa criar tarefas, ela
    // nasce travada (menos pra ele mesmo).
    public async Task<ProjectResponse> UseAsync(int userId, int id)
    {
        var template = await WithBoard(Visible.AsNoTracking()).FirstOrDefaultAsync(t => t.Id == id)
            ?? throw new NotFoundException(TemplateNotFound);
        var isOwner = template.OwnerId == userId;
        Translate(template);

        var project = await _projects.CreateFromTemplateAsync(
            userId, template, tasksLocked: !template.AllowNewTasks && !isOwner);

        // o contador é de pessoas, e o criador não infla o próprio número
        if (!isOwner && !await _db.TemplateUses.AnyAsync(u => u.TemplateId == id && u.UserId == userId))
            await AddOnceAsync(new TemplateUse { TemplateId = id, UserId = userId });

        return project;
    }

    public async Task SetLikeAsync(int userId, int id, bool liked)
    {
        await EnsureVisibleAsync(id);
        var mine = _db.TemplateLikes.Where(l => l.TemplateId == id && l.UserId == userId);

        if (!liked) await mine.ExecuteDeleteAsync();
        else if (!await mine.AnyAsync()) await AddOnceAsync(new TemplateLike { TemplateId = id, UserId = userId });
    }

    // Curtida, uso e denúncia são um por pessoa. Dois cliques ao mesmo tempo: o banco recusa
    // o segundo, e tudo bem, porque o primeiro já entrou.
    private async Task AddOnceAsync(object row)
    {
        _db.Add(row);
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            _db.ChangeTracker.Clear();
        }
    }

    // ---------- denunciar ----------

    // commentId null = o template inteiro. Denunciar de novo não cria outra linha
    // (ver AddOnceAsync), e a resposta é a mesma.
    public async Task ReportAsync(int userId, int id, int? commentId, TemplateReportRequest request)
    {
        if (TemplateRules.ValidateReport(request.Reason, request.Details) is { } error)
            throw new BadRequestException(error);

        // null: um oficial do Kanbular, que não tem dono
        var ownerId = await Visible.Where(t => t.Id == id).Select(t => new { t.OwnerId }).FirstOrDefaultAsync()
            ?? throw new NotFoundException(TemplateNotFound);
        var authorId = ownerId.OwnerId;
        if (commentId is not null)
        {
            authorId = await VisibleComments.Where(c => c.Id == commentId && c.TemplateId == id)
                .Select(c => (int?)c.AuthorId).FirstOrDefaultAsync()
                ?? throw new NotFoundException(T("Comentário não encontrado."));
        }
        if (authorId is null) throw new BadRequestException(T("Os templates do Kanbular não recebem denúncia."));
        if (authorId == userId) throw new BadRequestException(T("Você não pode denunciar o que você mesmo publicou."));

        await AddOnceAsync(new TemplateReport
        {
            TemplateId = id,
            CommentId = commentId,
            ReporterId = userId,
            Reason = request.Reason!,
            Details = request.Details?.Trim() ?? "",
        });
        _logger.LogInformation("Template {TemplateId} (comentário {CommentId}) denunciado", id, commentId);
    }

    // ---------- comentários ----------

    // do mais novo pro mais antigo. before: continua a partir deste (o "Ver mais")
    public async Task<List<TemplateCommentResponse>> ListCommentsAsync(int userId, int id, int? before = null)
    {
        await EnsureVisibleAsync(id);
        var comments = VisibleComments.Where(c => c.TemplateId == id && (before == null || c.Id < before));
        return await ToCommentsAsync(userId, comments);
    }

    public async Task<TemplateCommentResponse> AddCommentAsync(int userId, int id, string text)
    {
        await EnsureVisibleAsync(id);
        if (TemplateRules.ValidateComment(text) is { } error) throw new BadRequestException(error);

        var checkedBy = await CheckAsync(T("O comentário"), [text]);

        var comment = new TemplateComment { TemplateId = id, AuthorId = userId, Text = text.Trim() };
        await using (var transaction = await _db.Database.BeginTransactionAsync())
        {
            await _db.LockPersonAsync(userId);
            await EnsureNotSpamAsync(comment);
            _db.TemplateComments.Add(comment);
            await _db.SaveChangesAsync();
            await QueueReviewAsync(checkedBy, id, comment.Id);
            await transaction.CommitAsync();
        }

        return (await ToCommentsAsync(userId, _db.TemplateComments.Where(c => c.Id == comment.Id))).Single();
    }

    public async Task DeleteCommentAsync(int userId, int id, int commentId)
    {
        var deleted = await _db.TemplateComments
            .Where(c => c.Id == commentId && c.TemplateId == id
                && (c.AuthorId == userId || _db.Templates.Any(t => t.Id == id && t.OwnerId == userId)))
            .ExecuteDeleteAsync();
        if (deleted == 0) throw new NotFoundException(T("Comentário não encontrado."));
    }

    // ---------- filtro de conteúdo (ver ContentModerator) ----------

    // Antes de abrir a transação: a resposta vem de fora e pode demorar.
    // what: "O template", o começo da mensagem de recusa
    private async Task<ModerationResult> CheckAsync(string what, IEnumerable<string> texts)
    {
        var result = await _moderator.CheckTextAsync(texts);
        if (result.Verdict == Verdict.Refused)
            throw new BadRequestException(T($"{what} não foi publicado: {ModerationRules.Reason(result)}."));
        return result;
    }

    private static IEnumerable<string> TextsOf(SaveTemplateRequest request) =>
        [
            request.Title,
            request.Summary,
            .. request.Columns.SelectMany(c =>
                c.Tasks.SelectMany(t => new[] { t.Title, TemplateRules.CleanDescription(t.Description) }).Prepend(c.Name)),
        ];

    // na dúvida, ou se o filtro não respondeu, vai pro ar e entra na fila de denúncias do painel
    private async Task QueueReviewAsync(ModerationResult result, int templateId, int? commentId = null)
    {
        if (result.Verdict == Verdict.Clean) return;
        _db.TemplateReports.Add(new TemplateReport
        {
            TemplateId = templateId,
            CommentId = commentId,
            Reason = TemplateRules.AutomaticReason,
            Details = ModerationRules.Explain(result),
        });
        await _db.SaveChangesAsync();
    }

    // ---------- anti-spam (ver SpamRules) ----------

    // Os dois precisam de uma transação com a pessoa travada (ver PersonLock)
    private async Task EnsureCanPublishTodayAsync(int userId)
    {
        var max = await IsNewAccountAsync(userId) ? SpamRules.MaxTemplatesPerDayNewAccount : SpamRules.MaxTemplatesPerDay;
        var since = DateTime.UtcNow.AddDays(-1);
        if (await _db.Templates.CountAsync(t => t.OwnerId == userId && t.CreatedAt >= since) >= max)
            throw new BadRequestException(T($"Você já publicou {max} templates nas últimas 24 horas. Tente de novo mais tarde."));
    }

    private async Task EnsureNotSpamAsync(TemplateComment comment)
    {
        var since = DateTime.UtcNow.AddDays(-1);
        var recent = await _db.TemplateComments
            .Where(c => c.AuthorId == comment.AuthorId && c.CreatedAt >= since)
            .Select(c => new { c.TemplateId, c.Text })
            .ToListAsync();

        var fingerprint = SpamRules.Fingerprint(comment.Text);
        var same = recent.Where(c => SpamRules.Fingerprint(c.Text) == fingerprint).ToList();
        if (same.Count >= SpamRules.MaxSameComment || same.Any(c => c.TemplateId == comment.TemplateId))
            throw new BadRequestException(T("Você já fez esse comentário."));

        var max = await IsNewAccountAsync(comment.AuthorId)
            ? SpamRules.MaxCommentsPerDayNewAccount
            : SpamRules.MaxCommentsPerDay;
        if (recent.Count >= max)
            throw new BadRequestException(T($"Você já fez {max} comentários nas últimas 24 horas. Tente de novo mais tarde."));
    }

    private async Task<bool> IsNewAccountAsync(int userId) => SpamRules.IsNewAccount(
        await _db.Users.Where(u => u.Id == userId).Select(u => u.CreatedAt).FirstAsync(), DateTime.UtcNow);

    // ---------- ajudantes ----------

    private static IQueryable<Template> WithBoard(IQueryable<Template> templates) =>
        templates.Include(t => t.Columns).ThenInclude(c => c.Tasks);

    private async Task EnsureVisibleAsync(int id)
    {
        if (!await Visible.AnyAsync(t => t.Id == id)) throw new NotFoundException(TemplateNotFound);
    }

    // Um oficial no idioma do pedido. A Key das colunas continua a mesma. Só pra template que
    // não vai ser salvo (AsNoTracking): o banco guarda a versão em português.
    private static void Translate(Template template)
    {
        if (OfficialTemplates.Translated(template.OfficialKey) is not { } content) return;
        var keys = template.Columns.OrderBy(c => c.Position).Select(c => c.Key).ToList();
        template.Columns.Clear();
        Fill(template, content);
        // o banco ainda pode estar com a versão anterior, com outras colunas (ver SyncOfficialsAsync)
        foreach (var (column, key) in template.Columns.Zip(keys)) column.Key = key;
    }

    private static void Fill(Template template, SaveTemplateRequest request)
    {
        template.Title = request.Title.Trim();
        template.Summary = request.Summary.Trim();
        template.Category = request.Category;
        template.Color = request.Color;
        template.Style = request.Style;
        template.AllowNewTasks = request.AllowNewTasks;
        template.SearchText = TemplateRules.Normalize($"{template.Title} {template.Summary}");

        var defaults = ColumnRules.Defaults.Select(c => c.Key).ToHashSet();
        for (var i = 0; i < request.Columns.Count; i++)
        {
            var column = request.Columns[i];
            // cada padrão só pode aparecer uma vez: Remove devolve false na segunda
            var key = column.Key is not null && defaults.Remove(column.Key) ? column.Key : ColumnRules.NewKey();
            template.Columns.Add(new TemplateColumn
            {
                Key = key,
                Name = ColumnRules.StoredName(key, column.Name.Trim()),
                Position = i,
                Tasks = column.Tasks.Select((t, position) => new TemplateTask
                {
                    Title = t.Title.Trim(),
                    Description = TemplateRules.CleanDescription(t.Description),
                    Priority = t.Priority,
                    Position = position,
                }).ToList(),
            });
        }
    }

    // o card já com os números, numa consulta só (mais uma pros criadores)
    private async Task<List<TemplateCardResponse>> ToCardsAsync(int userId, IQueryable<Template> templates)
    {
        var rows = await templates
            .Select(t => new
            {
                Template = new
                {
                    t.Id, t.OwnerId, t.OfficialKey, t.Title, t.Summary, t.Category, t.Color, t.Style, t.AllowNewTasks,
                    t.CreatedAt, t.UpdatedAt,
                },
                Likes = _db.TemplateLikes.Count(l => l.TemplateId == t.Id),
                Liked = _db.TemplateLikes.Any(l => l.TemplateId == t.Id && l.UserId == userId),
                Uses = _db.TemplateUses.Count(u => u.TemplateId == t.Id),
                Comments = VisibleComments.Count(c => c.TemplateId == t.Id),
                Columns = t.Columns
                    .OrderBy(c => c.Position)
                    .Select(c => new TemplateColumnSummary(c.Name, c.Tasks.Count))
                    .ToList(),
            })
            .ToListAsync();

        var people = await PeopleAsync(rows.Select(r => r.Template.OwnerId).OfType<int>());

        return rows.Select(r =>
        {
            // um oficial no idioma do pedido
            var translated = OfficialTemplates.Translated(r.Template.OfficialKey);
            return new TemplateCardResponse(
                r.Template.Id,
                translated?.Title ?? r.Template.Title,
                translated?.Summary ?? r.Template.Summary,
                r.Template.Category,
                r.Template.Color,
                r.Template.Style,
                r.Template.AllowNewTasks,
                r.Template.CreatedAt,
                r.Template.UpdatedAt,
                r.Template.OwnerId is { } ownerId ? people[ownerId] : KanbularAuthor,
                r.Template.OwnerId is null,
                r.Template.OwnerId == userId,
                r.Likes,
                r.Liked,
                r.Uses,
                r.Comments,
                translated?.Columns.Select(c => new TemplateColumnSummary(c.Name, c.Tasks.Count)).ToList() ?? r.Columns);
        }).ToList();
    }

    private async Task<List<TemplateCommentResponse>> ToCommentsAsync(int userId, IQueryable<TemplateComment> comments)
    {
        var rows = await comments
            .OrderByDescending(c => c.Id)
            .Take(TemplateRules.CommentsPageSize)
            .Select(c => new
            {
                c.Id, c.Text, c.CreatedAt, c.AuthorId,
                CanDelete = c.AuthorId == userId
                    || _db.Templates.Any(t => t.Id == c.TemplateId && t.OwnerId == userId),
            })
            .ToListAsync();

        var people = await PeopleAsync(rows.Select(r => r.AuthorId));
        return rows
            .Select(r => new TemplateCommentResponse(r.Id, r.Text, r.CreatedAt, people[r.AuthorId], r.CanDelete))
            .ToList();
    }

    private async Task<Dictionary<int, TemplateAuthor>> PeopleAsync(IEnumerable<int> userIds)
    {
        var ids = userIds.Distinct().ToList();
        return (await _db.Users.Where(u => ids.Contains(u.Id)).ToPublicPeopleAsync())
            .ToDictionary(p => p.Key, p => new TemplateAuthor(p.Value.Name, p.Value.Avatar));
    }
}
