using System.IO.Compression;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Kanbular.Api.Data;
using Kanbular.Api.Entities;
using Kanbular.Api.Localization;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// "Baixar meus dados": o acesso e a portabilidade do art. 18 da LGPD. Um .zip com
// tudo que é da pessoa, em JSON (abre em qualquer editor e outro sistema consegue
// ler), mais os arquivos que ela enviou. Os nomes dos arquivos e dos campos vão no idioma
// da pessoa (ver Localization/ExportNames.cs) porque quem lê é ela, não o nosso front.
//
// Dos outros só sai o que ela já vê no site: o nome público.
public class DataExportService
{
    public const string RateLimitPolicy = "export";
    public const int MaxPerHour = 5; // lê a conta inteira do banco: não dá pra pedir sem parar

    private static readonly JsonSerializerOptions Json = new()
    {
        WriteIndented = true,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping, // "ação", e não "a\u00e7\u00e3o"
    };

    private readonly AppDbContext _db;

    public DataExportService(AppDbContext db)
    {
        _db = db;
    }

    // Um pedaço de cada vez: um projeto, um arquivo... O que já foi escrito sai da memória.
    public async Task WriteAsync(int userId, Stream output, CancellationToken stop = default)
    {
        await using var zip = await ZipArchive.CreateAsync(output, ZipArchiveMode.Create, leaveOpen: true, null, stop);

        await WriteAsync(zip, ExportNames.Of("LEIA-ME") + ".txt", System.Text.Encoding.UTF8.GetBytes(ExportNames.ReadMe), stop);
        await WriteJsonAsync(zip, ExportNames.Of("conta") + ".json", await AccountAsync(userId, stop), stop);

        var photo = await _db.Users.Where(u => u.Id == userId && u.Photo != null)
            .Select(u => new { u.Photo, u.PhotoType }).FirstOrDefaultAsync(stop);
        if (photo is not null)
            await WriteAsync(zip, $"{ExportNames.Of("foto-de-perfil")}.{photo.PhotoType!.Split('/')[1]}", photo.Photo!, stop);

        foreach (var id in await _db.ProjectsOf(userId).OrderBy(p => p.Id).Select(p => p.Id).ToListAsync(stop))
        {
            var project = await _db.Projects.AsNoTracking().Include(p => p.Columns).FirstOrDefaultAsync(p => p.Id == id, stop);
            if (project is null) continue; // excluído enquanto o arquivo era montado
            await WriteJsonAsync(
                zip, $"{ExportNames.Of("projetos")}/{id}-{FileNameOf(ProjectNameOf(project))}.json", await ProjectAsync(project, stop), stop);
        }

        foreach (var id in await _db.Templates.Where(t => t.OwnerId == userId).OrderBy(t => t.Id).Select(t => t.Id).ToListAsync(stop))
        {
            var template = await _db.Templates.AsNoTracking()
                .Include(t => t.Columns).ThenInclude(c => c.Tasks)
                .FirstOrDefaultAsync(t => t.Id == id, stop);
            if (template is null) continue;
            await WriteJsonAsync(zip, $"{ExportNames.Of("templates")}/{id}-{FileNameOf(template.Title)}.json", TemplateOf(template), stop);
        }

        foreach (var id in await _db.Attachments.Where(a => a.OwnerId == userId).OrderBy(a => a.Id).Select(a => a.Id).ToListAsync(stop))
        {
            var file = await _db.Attachments.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id, stop);
            if (file is null) continue;
            var name = FileNameOf(Path.GetFileNameWithoutExtension(file.FileName)) + Path.GetExtension(file.FileName);
            await WriteAsync(zip, $"{ExportNames.Of("arquivos")}/{id}-{name}", file.Data, stop);
        }
    }

    // ---------- conta.json ----------

    private async Task<object> AccountAsync(int userId, CancellationToken stop)
    {
        var user = await _db.Users.AsNoTracking().FirstAsync(u => u.Id == userId, stop);

        var links = await _db.Collaborations
            .Where(c => c.RequesterId == userId || c.AddresseeId == userId)
            .ToListAsync(stop);
        var shared = await (
            from m in _db.ProjectMembers
            join p in _db.Projects on m.ProjectId equals p.Id
            where m.UserId == userId
            select new { p.Name, p.OwnerId, m.IsAdmin, m.AddedAt }).ToListAsync(stop);
        var others = links.Select(c => c.RequesterId == userId ? c.AddresseeId : c.RequesterId)
            .Concat(shared.Select(s => s.OwnerId)).Distinct().ToList();
        var names = await _db.Users.Where(u => others.Contains(u.Id)).ToPublicPeopleAsync();

        return new
        {
            nome = user.Name,
            nomePublico = user.DisplayName,
            pronomes = user.Pronouns,
            cargo = user.JobTitle,
            email = user.Email,
            emailConfirmadoEm = user.EmailConfirmedAt,
            entraComSenha = user.PasswordHash != "", // a senha em si nem nós sabemos
            corDoAvatar = user.AvatarColor,
            codigoDeColaboracao = user.CollabCode,
            contaCriadaEm = user.CreatedAt,
            termosAceitos = new { versao = user.TermsVersion, em = user.TermsAcceptedAt },
            sessoes = await _db.Sessions.Where(s => s.UserId == userId).OrderBy(s => s.CreatedAt)
                .Select(s => new { navegador = s.UserAgent, entrouEm = s.CreatedAt, ultimoAcesso = s.LastSeenAt })
                .ToListAsync(stop),
            colaboradores = links.Select(c =>
            {
                var sent = c.RequesterId == userId;
                return new
                {
                    nome = names[sent ? c.AddresseeId : c.RequesterId].Name,
                    pedidoFeitoPor = sent ? T("você") : T("a outra pessoa"),
                    pedidoEm = c.CreatedAt,
                    aceitoEm = c.AcceptedAt,
                };
            }),
            projetosDeOutrasPessoas = shared.Select(s => new
            {
                projeto = s.Name, dono = names[s.OwnerId].Name, papel = s.IsAdmin ? T("admin") : T("membro"), entrouEm = s.AddedAt,
            }),
            tarefasComVoceComoResponsavel = await _db.VisibleTasks(userId).Where(t => t.AssigneeId == userId)
                .OrderBy(t => t.Id).Select(t => new { id = t.Id, titulo = t.Title }).ToListAsync(stop),
            comentariosEmTarefas = await (
                from c in _db.TaskComments
                where c.AuthorId == userId
                orderby c.Id
                select new { tarefa = c.TaskId, texto = c.Text, em = c.CreatedAt }).ToListAsync(stop),
            // o que apareceu no sino dos outros; some depois de 30 dias
            notificacoesGeradas = await _db.Activities.Where(a => a.ActorId == userId).OrderBy(a => a.Id)
                .Select(a => new { tipo = a.Type, tarefa = a.TaskTitle, em = a.CreatedAt }).ToListAsync(stop),
            marketplace = new
            {
                comentarios = (await (
                    from c in _db.TemplateComments
                    join t in _db.Templates on c.TemplateId equals t.Id
                    where c.AuthorId == userId
                    orderby c.Id
                    select new { t.OfficialKey, t.Title, c.Text, c.CreatedAt }).ToListAsync(stop))
                    .Select(c => new
                    {
                        template = OfficialTemplates.TitleOf(c.OfficialKey, c.Title), texto = c.Text, em = c.CreatedAt,
                    }),
                curtidas = (await (
                    from l in _db.TemplateLikes
                    join t in _db.Templates on l.TemplateId equals t.Id
                    where l.UserId == userId
                    select new { t.OfficialKey, t.Title }).ToListAsync(stop))
                    .Select(t => OfficialTemplates.TitleOf(t.OfficialKey, t.Title)),
                usados = (await (
                    from u in _db.TemplateUses
                    join t in _db.Templates on u.TemplateId equals t.Id
                    where u.UserId == userId
                    select new { t.OfficialKey, t.Title }).ToListAsync(stop))
                    .Select(t => OfficialTemplates.TitleOf(t.OfficialKey, t.Title)),
                denuncias = await (
                    from r in _db.TemplateReports
                    join t in _db.Templates on r.TemplateId equals t.Id
                    where r.ReporterId == userId
                    orderby r.Id
                    select new { template = t.Title, motivo = r.Reason, detalhes = r.Details, em = r.CreatedAt })
                    .ToListAsync(stop),
            },
        };
    }

    // ---------- projetos e templates ----------

    private async Task<object> ProjectAsync(Project project, CancellationToken stop)
    {
        var tasks = (await _db.Tasks.AsNoTracking().Where(t => t.ProjectId == project.Id).OrderBy(t => t.Position).ToListAsync(stop))
            .ToLookup(t => t.Status);
        var comments = (await _db.TaskComments
                .Where(c => _db.Tasks.Any(t => t.Id == c.TaskId && t.ProjectId == project.Id))
                .OrderBy(c => c.Id).ToListAsync(stop))
            .ToLookup(c => c.TaskId);
        var files = (await _db.Attachments
                .Where(a => !a.Inline && _db.Tasks.Any(t => t.Id == a.TaskId && t.ProjectId == project.Id))
                .OrderBy(a => a.Id).Select(a => new { a.TaskId, a.FileName }).ToListAsync(stop))
            .ToLookup(a => a.TaskId);

        var ids = tasks.SelectMany(g => g).Select(t => t.AssigneeId)
            .Concat(comments.SelectMany(g => g).Select(c => c.AuthorId)).OfType<int>().Distinct().ToList();
        var names = await _db.Users.Where(u => ids.Contains(u.Id)).ToPublicPeopleAsync();
        string? NameOf(int? id) => id is { } personId ? names.GetValueOrDefault(personId)?.Name : null;

        return new
        {
            nome = ProjectNameOf(project),
            criadoEm = project.CreatedAt,
            principal = project.IsMain,
            colunas = project.Columns.OrderBy(c => c.Position).Select(c => new
            {
                nome = ColumnNameOf(c.Key, c.Name),
                tarefas = tasks[c.Key].Select(t => new
                {
                    id = t.Id,
                    titulo = t.Title,
                    descricao = t.Description,
                    prioridade = t.Priority,
                    criadaEm = t.CreatedAt,
                    responsavel = NameOf(t.AssigneeId),
                    etiquetas = t.Labels,
                    checklist = t.Checklist.Select(i => new { item = i.Text, feito = i.Done }),
                    anexos = files[t.Id].Select(a => a.FileName),
                    comentarios = comments[t.Id].Select(k => new
                    {
                        autor = NameOf(k.AuthorId) ?? T("Conta excluída"), texto = k.Text, em = k.CreatedAt,
                    }),
                }),
            }),
        };
    }

    private static object TemplateOf(Template template) => new
    {
        titulo = template.Title,
        resumo = template.Summary,
        categoria = template.Category,
        publicadoEm = template.CreatedAt,
        colunas = template.Columns.OrderBy(c => c.Position).Select(c => new
        {
            nome = ColumnNameOf(c.Key, c.Name),
            tarefas = c.Tasks.OrderBy(t => t.Position)
                .Select(t => new { titulo = t.Title, descricao = t.Description, prioridade = t.Priority }),
        }),
    };

    // ---------- ajudantes ----------

    // os nomes que o próprio Kanbular deu aparecem como no site, no idioma da pessoa
    private static string ProjectNameOf(Project project) =>
        project.IsMain && project.Name == ProjectRules.MainName ? T(project.Name) : project.Name;

    private static string ColumnNameOf(string key, string name) =>
        ColumnRules.Defaults.Any(d => d.Key == key && d.Name == name) ? T(name) : name;

    // só letras, números, espaço, ponto e traço: o Windows recusa extrair o resto
    private static string FileNameOf(string name)
    {
        var clean = string.Concat(name.Select(c => char.IsLetterOrDigit(c) || c is ' ' or '-' or '_' or '.' ? c : '_'));
        return TextRules.Cut(clean, 60).Trim(' ', '.');
    }

    private static Task WriteJsonAsync(ZipArchive zip, string name, object content, CancellationToken stop)
    {
        var json = JsonSerializer.SerializeToNode(content, Json);
        Translate(json);
        return WriteAsync(zip, name, JsonSerializer.SerializeToUtf8Bytes(json, Json), stop);
    }

    // troca o nome dos campos; o que a pessoa escreveu fica nos valores, e nele não mexe
    private static void Translate(JsonNode? node)
    {
        if (node is JsonArray items) foreach (var item in items) Translate(item);
        if (node is not JsonObject fields) return;

        foreach (var (name, value) in fields.ToList())
        {
            fields.Remove(name);
            fields.Add(ExportNames.Of(name), value);
            Translate(value);
        }
    }

    private static async Task WriteAsync(ZipArchive zip, string name, byte[] content, CancellationToken stop)
    {
        await using var entry = await zip.CreateEntry(name, CompressionLevel.Fastest).OpenAsync(stop);
        await entry.WriteAsync(content, stop);
    }
}
