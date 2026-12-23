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
    private const string TemplateNotFound = "Template não encontrado.";

    private readonly AppDbContext _db;
    private readonly ProjectService _projects;
    private readonly ILogger<TemplateService> _logger;

    public TemplateService(AppDbContext db, ProjectService projects, ILogger<TemplateService> logger)
    {
        _db = db;
        _projects = projects;
        _logger = logger;
    }

    // conta bloqueada pelo painel some do Marketplace, com tudo que publicou
    private IQueryable<Template> Visible =>
        _db.Templates.Where(t => _db.Users.Any(u => u.Id == t.OwnerId && u.BlockedAt == null));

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

        var template = new Template { OwnerId = userId };
        Fill(template, request);
        _db.Templates.Add(template);
        await _db.SaveChangesAsync();

        _logger.LogInformation("Template {TemplateId} publicado pelo usuário {UserId}", template.Id, userId);
        return await GetAsync(userId, template.Id);
    }

    // troca tudo pelo que veio; as cópias já feitas não mudam
    public async Task<TemplateResponse> UpdateAsync(int userId, int id, SaveTemplateRequest request)
    {
        var template = await WithBoard(_db.Templates).FirstOrDefaultAsync(t => t.Id == id && t.OwnerId == userId)
            ?? throw new NotFoundException(TemplateNotFound);
        if (TemplateRules.Validate(request) is { } error) throw new BadRequestException(error);

        // Limpar a lista apaga as colunas antigas (e as tarefas delas) no SaveChanges,
        // na mesma transação em que as novas entram
        template.Columns.Clear();
        Fill(template, request);
        template.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return await GetAsync(userId, id);
    }

    public async Task DeleteAsync(int userId, int id)
    {
        var deleted = await _db.Templates.Where(t => t.Id == id && t.OwnerId == userId).ExecuteDeleteAsync();
        if (deleted == 0) throw new NotFoundException(TemplateNotFound);

        _logger.LogInformation("Template {TemplateId} excluído pelo usuário {UserId}", id, userId);
    }

    // ---------- usar e curtir ----------

    // Cria a cópia em "Meus Projetos". A trava do criador vale pra todo mundo,
    // menos pra ele mesmo.
    public async Task<ProjectResponse> UseAsync(int userId, int id)
    {
        var template = await WithBoard(Visible.AsNoTracking()).FirstOrDefaultAsync(t => t.Id == id)
            ?? throw new NotFoundException(TemplateNotFound);
        var isOwner = template.OwnerId == userId;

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

    // Curtida e uso são um por pessoa. Dois cliques ao mesmo tempo: o banco recusa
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

        var comment = new TemplateComment { TemplateId = id, AuthorId = userId, Text = text.Trim() };
        _db.TemplateComments.Add(comment);
        await _db.SaveChangesAsync();

        return (await ToCommentsAsync(userId, _db.TemplateComments.Where(c => c.Id == comment.Id))).Single();
    }

    public async Task DeleteCommentAsync(int userId, int id, int commentId)
    {
        var deleted = await _db.TemplateComments
            .Where(c => c.Id == commentId && c.TemplateId == id
                && (c.AuthorId == userId || _db.Templates.Any(t => t.Id == id && t.OwnerId == userId)))
            .ExecuteDeleteAsync();
        if (deleted == 0) throw new NotFoundException("Comentário não encontrado.");
    }

    // ---------- ajudantes ----------

    private static IQueryable<Template> WithBoard(IQueryable<Template> templates) =>
        templates.Include(t => t.Columns).ThenInclude(c => c.Tasks);

    private async Task EnsureVisibleAsync(int id)
    {
        if (!await Visible.AnyAsync(t => t.Id == id)) throw new NotFoundException(TemplateNotFound);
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
            template.Columns.Add(new TemplateColumn
            {
                // cada padrão só pode aparecer uma vez: Remove devolve false na segunda
                Key = column.Key is not null && defaults.Remove(column.Key) ? column.Key : ColumnRules.NewKey(),
                Name = column.Name.Trim(),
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
                    t.Id, t.OwnerId, t.Title, t.Summary, t.Category, t.Color, t.Style, t.AllowNewTasks,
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

        var people = await PeopleAsync(rows.Select(r => r.Template.OwnerId));

        return rows.Select(r => new TemplateCardResponse(
            r.Template.Id,
            r.Template.Title,
            r.Template.Summary,
            r.Template.Category,
            r.Template.Color,
            r.Template.Style,
            r.Template.AllowNewTasks,
            r.Template.CreatedAt,
            r.Template.UpdatedAt,
            people[r.Template.OwnerId],
            r.Template.OwnerId == userId,
            r.Likes,
            r.Liked,
            r.Uses,
            r.Comments,
            r.Columns)).ToList();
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
