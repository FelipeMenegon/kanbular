using Kanbular.Api.Entities;

namespace Kanbular.Api.Data;

// Atalhos pra "só o que esta pessoa pode ver". Todo service de dados começa as
// consultas por aqui, assim ninguém esquece o filtro.
//
//   ...Of       = só o que é DONO (excluir o projeto, estatísticas)
//   Visible...  = dono ou membro (ver o quadro, a busca, os anexos)
//
// Pra saber o que a pessoa pode FAZER num projeto, ver ProjectAccess.cs.
//
// "this" no primeiro parâmetro cria um método de extensão: dá pra chamar
// _db.ProjectsOf(userId) como se o método fosse do próprio AppDbContext.
public static class Ownership
{
    public static IQueryable<Project> ProjectsOf(this AppDbContext db, int userId) =>
        db.Projects.Where(p => p.OwnerId == userId);

    public static IQueryable<Project> VisibleProjects(this AppDbContext db, int userId) =>
        db.Projects.Where(p => p.OwnerId == userId
            || db.ProjectMembers.Any(m => m.ProjectId == p.Id && m.UserId == userId));

    // task não tem dono próprio: quem vê o projeto vê as tasks dele
    public static IQueryable<TaskItem> VisibleTasks(this AppDbContext db, int userId) =>
        db.Tasks.Where(t => db.VisibleProjects(userId).Any(p => p.Id == t.ProjectId));

    // o histórico é das estatísticas, que são só dos projetos da própria pessoa
    public static IQueryable<TaskEvent> TaskEventsOf(this AppDbContext db, int userId) =>
        db.TaskEvents.Where(e => db.Projects.Any(p => p.Id == e.ProjectId && p.OwnerId == userId));

    // Imagem colada numa descrição que ainda não foi salva (TaskId null): só
    // quem colou. Depois de salva, vale o acesso ao projeto da task.
    public static IQueryable<TaskAttachment> VisibleAttachments(this AppDbContext db, int userId) =>
        db.Attachments.Where(a => a.TaskId == null
            ? a.OwnerId == userId
            : db.VisibleTasks(userId).Any(t => t.Id == a.TaskId));
}
