using Kanbular.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Project> Projects => Set<Project>();
    public DbSet<TaskItem> Tasks => Set<TaskItem>();
    public DbSet<TaskAttachment> Attachments => Set<TaskAttachment>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Project>(entity =>
        {
            entity.Property(p => p.Name).HasMaxLength(ProjectRules.MaxNameLength);
            entity.Property(p => p.Color).HasMaxLength(20);
            entity.Property(p => p.Style).HasMaxLength(20);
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

        modelBuilder.Entity<TaskAttachment>(entity =>
        {
            entity.ToTable("TaskAttachments");
            entity.HasIndex(a => a.TaskId);

            // apagar a task apaga os anexos junto
            entity.HasOne<TaskItem>()
                .WithMany()
                .HasForeignKey(a => a.TaskId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
