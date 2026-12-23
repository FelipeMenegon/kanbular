using System.Text.Json;
using Kanbular.Api.Entities;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Kanbular.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<UserSession> Sessions => Set<UserSession>();
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<TaskItem> Tasks => Set<TaskItem>();
    public DbSet<TaskAttachment> Attachments => Set<TaskAttachment>();
    public DbSet<TaskComment> TaskComments => Set<TaskComment>();
    public DbSet<TaskEvent> TaskEvents => Set<TaskEvent>();
    public DbSet<BoardColumn> Columns => Set<BoardColumn>();
    public DbSet<Collaboration> Collaborations => Set<Collaboration>();
    public DbSet<ProjectMember> ProjectMembers => Set<ProjectMember>();
    public DbSet<MemberBlockedColumn> MemberBlockedColumns => Set<MemberBlockedColumn>();
    public DbSet<ProjectInvite> ProjectInvites => Set<ProjectInvite>();
    public DbSet<ProjectActivity> Activities => Set<ProjectActivity>();
    public DbSet<ActivityRead> ActivityReads => Set<ActivityRead>();
    public DbSet<AdminLog> AdminLogs => Set<AdminLog>();
    public DbSet<Template> Templates => Set<Template>();
    public DbSet<TemplateLike> TemplateLikes => Set<TemplateLike>();
    public DbSet<TemplateUse> TemplateUses => Set<TemplateUse>();
    public DbSet<TemplateComment> TemplateComments => Set<TemplateComment>();
    public DbSet<TemplateReport> TemplateReports => Set<TemplateReport>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(entity =>
        {
            entity.HasIndex(u => u.Email).IsUnique();
            entity.Property(u => u.DisplayName).HasMaxLength(AuthRules.DisplayNameMaxLength);
            entity.Property(u => u.Pronouns).HasMaxLength(AuthRules.PronounsMaxLength);
            entity.Property(u => u.JobTitle).HasMaxLength(AuthRules.JobTitleMaxLength);
            entity.Property(u => u.AvatarColor).HasMaxLength(20);
            entity.Property(u => u.PhotoType).HasMaxLength(20);
            entity.HasIndex(u => u.PhotoId).IsUnique(); // busca de GET /api/photos/{id}

            // índice único: o banco recusa dois usuários com o mesmo código.
            // É ele que garante "não pode repetir" (o sorteio só torna raro).
            entity.Property(u => u.CollabCode).HasMaxLength(CollabRules.CodeLength);
            entity.HasIndex(u => u.CollabCode).IsUnique();

            entity.Property(u => u.TermsVersion).HasMaxLength(20);
        });

        modelBuilder.Entity<Collaboration>(entity =>
        {
            // duas chaves estrangeiras pra mesma tabela: quem pediu e quem recebeu.
            // Apagar qualquer um dos dois apaga o pedido/colaboração.
            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(c => c.RequesterId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(c => c.AddresseeId)
                .OnDelete(DeleteBehavior.Cascade);

            // Um pedido só por par (quem pediu -> quem recebeu). O caminho contrário
            // (B -> A quando A -> B já existe) é barrado por outro índice único, o
            // IX_Collaborations_Pair: o EF não sabe descrever, então ele só existe
            // na migration AddTaskDetailsAndLimits.
            entity.HasIndex(c => new { c.RequesterId, c.AddresseeId }).IsUnique();

            // "pedidos que eu recebi"
            entity.HasIndex(c => c.AddresseeId);
        });

        modelBuilder.Entity<UserSession>(entity =>
        {
            // o User-Agent pode vir enorme: guarda só o começo
            entity.Property(s => s.UserAgent).HasMaxLength(300);

            // apagar o usuário apaga as sessões dele
            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(s => s.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // "sessões deste usuário" é a consulta da tela Gerenciar conta
            entity.HasIndex(s => s.UserId);
        });


        modelBuilder.Entity<Project>(entity =>
        {
            entity.Property(p => p.Name).HasMaxLength(ProjectRules.MaxNameLength);
            entity.Property(p => p.Color).HasMaxLength(20);
            entity.Property(p => p.Style).HasMaxLength(20);

            // todo projeto tem dono; apagar o usuário apaga os projetos dele
            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(p => p.OwnerId)
                .OnDelete(DeleteBehavior.Cascade);

            // quase toda consulta começa por "projetos deste usuário"
            entity.HasIndex(p => p.OwnerId);

            // cada usuário tem só um projeto principal
            entity.HasIndex(p => new { p.OwnerId, p.IsMain }).IsUnique().HasFilter("\"IsMain\"");

            // apagar o projeto apaga as colunas dele
            entity.HasMany(p => p.Columns)
                .WithOne()
                .HasForeignKey(c => c.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ProjectMember>(entity =>
        {
            // apagar o projeto, ou a pessoa, tira ela do projeto
            entity.HasOne<Project>()
                .WithMany()
                .HasForeignKey(m => m.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(m => m.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // a mesma pessoa só entra uma vez em cada projeto
            entity.HasIndex(m => new { m.ProjectId, m.UserId }).IsUnique();

            // "projetos de que eu participo"
            entity.HasIndex(m => m.UserId);
        });

        modelBuilder.Entity<MemberBlockedColumn>(entity =>
        {
            // a chave é o par: a mesma coluna só é bloqueada uma vez por pessoa
            entity.HasKey(b => new { b.ProjectMemberId, b.ColumnId });

            // saiu do projeto, ou a coluna foi excluída: o bloqueio some junto
            entity.HasOne<ProjectMember>()
                .WithMany()
                .HasForeignKey(b => b.ProjectMemberId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<BoardColumn>()
                .WithMany()
                .HasForeignKey(b => b.ColumnId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ProjectInvite>(entity =>
        {
            // apagar o projeto, ou qualquer uma das duas pessoas, apaga o convite
            entity.HasOne<Project>()
                .WithMany()
                .HasForeignKey(i => i.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(i => i.InviterId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(i => i.InviteeId)
                .OnDelete(DeleteBehavior.Cascade);

            // um convite por pessoa em cada projeto, mesmo se dois admins
            // convidarem ao mesmo tempo
            entity.HasIndex(i => new { i.ProjectId, i.InviteeId }).IsUnique();

            // "convites que eu recebi"
            entity.HasIndex(i => i.InviteeId);
        });

        modelBuilder.Entity<ProjectActivity>(entity =>
        {
            entity.Property(a => a.Type).HasMaxLength(20);
            entity.Property(a => a.FromColumn).HasMaxLength(ColumnRules.MaxNameLength);
            entity.Property(a => a.ToColumn).HasMaxLength(ActivityRules.NameMaxLength);
            entity.Property(a => a.Priority).HasMaxLength(20);

            entity.HasOne<Project>()
                .WithMany()
                .HasForeignKey(a => a.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(a => a.ActorId)
                .OnDelete(DeleteBehavior.Cascade);

            // "as últimas deste projeto"; e a limpeza das antigas, só pela data
            entity.HasIndex(a => new { a.ProjectId, a.CreatedAt });
            entity.HasIndex(a => a.CreatedAt);
        });

        modelBuilder.Entity<ActivityRead>(entity =>
        {
            entity.HasKey(r => new { r.ActivityId, r.UserId });

            entity.HasOne<ProjectActivity>()
                .WithMany()
                .HasForeignKey(r => r.ActivityId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(r => r.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<AdminLog>(entity =>
        {
            entity.Property(l => l.Action).HasMaxLength(200);
            entity.Property(l => l.Ip).HasMaxLength(AdminLog.IpMaxLength);
        });

        // ---------- Marketplace ----------
        // apagar o template, ou a conta de quem publicou, apaga tudo daqui; os
        // projetos copiados dele continuam

        modelBuilder.Entity<Template>(entity =>
        {
            entity.Property(t => t.Title).HasMaxLength(TemplateRules.MaxTitleLength);
            entity.Property(t => t.Summary).HasMaxLength(TemplateRules.MaxSummaryLength);
            entity.Property(t => t.Category).HasMaxLength(20);
            entity.Property(t => t.Color).HasMaxLength(20);
            entity.Property(t => t.Style).HasMaxLength(20);

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(t => t.OwnerId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasMany(t => t.Columns)
                .WithOne()
                .HasForeignKey(c => c.TemplateId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(t => t.OwnerId);
            entity.HasIndex(t => t.Category);

            // único: duas APIs subindo juntas não publicam o mesmo oficial duas vezes
            entity.Property(t => t.OfficialKey).HasMaxLength(40);
            entity.HasIndex(t => t.OfficialKey).IsUnique();
        });

        modelBuilder.Entity<TemplateColumn>(entity =>
        {
            entity.ToTable("TemplateColumns");
            entity.Property(c => c.Key).HasMaxLength(20);
            entity.Property(c => c.Name).HasMaxLength(ColumnRules.MaxNameLength);

            entity.HasMany(c => c.Tasks)
                .WithOne()
                .HasForeignKey(t => t.TemplateColumnId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TemplateTask>(entity =>
        {
            entity.ToTable("TemplateTasks");
            entity.Property(t => t.Title).HasMaxLength(TaskRules.MaxTitleLength);
            entity.Property(t => t.Description).HasMaxLength(TemplateRules.MaxDescriptionLength);
            entity.Property(t => t.Priority).HasMaxLength(20);
        });

        // curtida e uso: a chave é o par, então é um por pessoa em cada template
        modelBuilder.Entity<TemplateLike>(entity =>
        {
            entity.HasKey(l => new { l.TemplateId, l.UserId });
            entity.HasOne<Template>().WithMany().HasForeignKey(l => l.TemplateId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<User>().WithMany().HasForeignKey(l => l.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TemplateUse>(entity =>
        {
            entity.HasKey(u => new { u.TemplateId, u.UserId });
            entity.HasOne<Template>().WithMany().HasForeignKey(u => u.TemplateId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<User>().WithMany().HasForeignKey(u => u.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TemplateComment>(entity =>
        {
            entity.Property(c => c.Text).HasMaxLength(TemplateRules.MaxCommentLength);
            entity.HasOne<Template>().WithMany().HasForeignKey(c => c.TemplateId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<User>().WithMany().HasForeignKey(c => c.AuthorId).OnDelete(DeleteBehavior.Cascade);

            // "os comentários deste template, do mais novo pro mais antigo"
            entity.HasIndex(c => new { c.TemplateId, c.Id });
        });

        modelBuilder.Entity<TemplateReport>(entity =>
        {
            entity.Property(r => r.Reason).HasMaxLength(20);
            entity.Property(r => r.Details).HasMaxLength(TemplateRules.MaxReportLength);
            entity.HasOne<Template>().WithMany().HasForeignKey(r => r.TemplateId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<TemplateComment>().WithMany().HasForeignKey(r => r.CommentId).OnDelete(DeleteBehavior.Cascade);
            // quem denunciou pode excluir a conta: a denúncia continua valendo
            entity.HasOne<User>().WithMany().HasForeignKey(r => r.ReporterId).OnDelete(DeleteBehavior.SetNull);

            // uma denúncia por pessoa pra cada coisa. Dois índices porque, num índice
            // único, o banco trata cada null (CommentId) como um valor diferente
            entity.HasIndex(r => new { r.TemplateId, r.ReporterId }).IsUnique().HasFilter("\"CommentId\" IS NULL");
            entity.HasIndex(r => new { r.CommentId, r.ReporterId }).IsUnique();
        });

        modelBuilder.Entity<BoardColumn>(entity =>
        {
            entity.Property(c => c.Sort).HasMaxLength(10).HasDefaultValue(ColumnRules.SortNewest);

            // a Key identifica a coluna dentro do projeto (é o Status das tasks)
            entity.HasIndex(c => new { c.ProjectId, c.Key }).IsUnique();
            entity.Property(c => c.Key).HasMaxLength(20);
            entity.Property(c => c.Name).HasMaxLength(ColumnRules.MaxNameLength);
            entity.Property(c => c.Color).HasMaxLength(20);
        });

        // as colunas do quadro são por projeto: quase toda consulta filtra por (projeto, status)
        modelBuilder.Entity<TaskItem>(entity =>
        {
            entity.HasIndex(t => new { t.ProjectId, t.Status });

            // apagar o projeto apaga as tasks (e, por elas, os anexos)
            entity.HasOne<Project>()
                .WithMany()
                .HasForeignKey(t => t.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);

            // excluiu a conta: a tarefa fica, sem responsável
            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(t => t.AssigneeId)
                .OnDelete(DeleteBehavior.SetNull);

            AsJson(entity.Property(t => t.Labels));
            AsJson(entity.Property(t => t.Checklist));
        });

        modelBuilder.Entity<TaskComment>(entity =>
        {
            entity.Property(c => c.Text).HasMaxLength(TaskRules.MaxCommentLength);

            // "os comentários desta task, em ordem"
            entity.HasIndex(c => new { c.TaskId, c.Id });

            entity.HasOne<TaskItem>()
                .WithMany()
                .HasForeignKey(c => c.TaskId)
                .OnDelete(DeleteBehavior.Cascade);

            // excluiu a conta: o comentário fica, sem o nome
            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(c => c.AuthorId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // as estatísticas leem o histórico por projeto (ou de todos)
        modelBuilder.Entity<TaskEvent>(entity =>
        {
            entity.HasIndex(e => new { e.ProjectId, e.CreatedAt });
            entity.Property(e => e.FromStatus).HasMaxLength(20);
            entity.Property(e => e.ToStatus).HasMaxLength(20);

            // apagar a task (ou o projeto dela) apaga o histórico junto
            entity.HasOne<TaskItem>()
                .WithMany()
                .HasForeignKey(e => e.TaskId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TaskAttachment>(entity =>
        {
            entity.ToTable("TaskAttachments");
            entity.HasIndex(a => a.TaskId);

            // Excluiu a conta: o que ela anexou nos projetos dos outros continua lá.
            // (O dos projetos dela sai junto com o projeto.)
            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(a => a.OwnerId)
                .OnDelete(DeleteBehavior.SetNull);

            // "quanto espaço esta pessoa já usa"
            entity.HasIndex(a => a.OwnerId);

            // apagar a task apaga os anexos junto
            entity.HasOne<TaskItem>()
                .WithMany()
                .HasForeignKey(a => a.TaskId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }

    // uma lista pequena numa coluna de texto, em JSON
    private static void AsJson<T>(PropertyBuilder<List<T>> property) => property.HasConversion(
        list => JsonSerializer.Serialize(list, JsonSerializerOptions.Default),
        json => JsonSerializer.Deserialize<List<T>>(json, JsonSerializerOptions.Default) ?? new List<T>(),
        // como o EF percebe que a lista mudou: comparando item por item
        new ValueComparer<List<T>>(
            (a, b) => a!.SequenceEqual(b!),
            list => list.Aggregate(0, (hash, item) => HashCode.Combine(hash, item)),
            list => list.ToList()));
}
