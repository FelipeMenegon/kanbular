using System.Security.Claims;
using Kanbular.Api.Models;

namespace Kanbular.Api.Data;

// Atalhos pra "só o que é do usuário logado". Todo controller de dados começa
// as consultas por aqui, assim ninguém esquece o filtro do dono.
//
// "this" no primeiro parâmetro cria um método de extensão: dá pra chamar
// _db.ProjectsOf(userId) como se o método fosse do próprio AppDbContext.
public static class Ownership
{
    // o id do usuário logado, lido do crachá (claim NameIdentifier) que o
    // AuthController gravou no cookie. Só funciona em rota com [Authorize].
    public static int GetUserId(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);

    public static IQueryable<Project> ProjectsOf(this AppDbContext db, int userId) =>
        db.Projects.Where(p => p.OwnerId == userId);

    // task não tem dono próprio: ela é de quem é dono do projeto dela
    public static IQueryable<TaskItem> TasksOf(this AppDbContext db, int userId) =>
        db.Tasks.Where(t => db.Projects.Any(p => p.Id == t.ProjectId && p.OwnerId == userId));

    public static IQueryable<TaskEvent> TaskEventsOf(this AppDbContext db, int userId) =>
        db.TaskEvents.Where(e => db.Projects.Any(p => p.Id == e.ProjectId && p.OwnerId == userId));

    public static IQueryable<TaskAttachment> AttachmentsOf(this AppDbContext db, int userId) =>
        db.Attachments.Where(a => a.OwnerId == userId);
}
