using Kanbular.Api.Entities;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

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
    public DbSet<TaskEvent> TaskEvents => Set<TaskEvent>();
    public DbSet<BoardColumn> Columns => Set<BoardColumn>();
    public DbSet<Collaboration> Collaborations => Set<Collaboration>();
    public DbSet<ProjectMember> ProjectMembers => Set<ProjectMember>();
    public DbSet<MemberBlockedColumn> MemberBlockedColumns => Set<MemberBlockedColumn>();
    public DbSet<ProjectInvite> ProjectInvites => Set<ProjectInvite>();
    public DbSet<ProjectActivity> Activities => Set<ProjectActivity>();
    public DbSet<ActivityRead> ActivityReads => Set<ActivityRead>();
    public DbSet<AdminLog> AdminLogs => Set<AdminLog>();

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

            // um pedido só por par (quem pediu -> quem recebeu). O caminho
            // contrário (B -> A quando A -> B já existe) o service trata.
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
            entity.Property(a => a.ToColumn).HasMaxLength(ColumnRules.MaxNameLength);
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

            // apagar o usuário apaga os anexos dele
            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(a => a.OwnerId)
                .OnDelete(DeleteBehavior.Cascade);

            // apagar a task apaga os anexos junto
            entity.HasOne<TaskItem>()
                .WithMany()
                .HasForeignKey(a => a.TaskId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
