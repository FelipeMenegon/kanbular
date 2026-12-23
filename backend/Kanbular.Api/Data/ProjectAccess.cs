using Kanbular.Api.Errors;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Data;

// O que uma pessoa pode fazer num projeto. É o único lugar com essas regras:
//
//   dono    tudo
//   admin   mexe em todas as colunas e cuida dos membros; convida se o dono deixar
//   membro  mexe só nas colunas liberadas pra ele
//
// Num projeto travado (TasksLocked), ninguém cria nem exclui tarefas, nem mexe nas
// colunas: é como o criador do template quis. O dono da cópia pode destravar.
//
// Quem não participa do projeto nem chega a ter um ProjectAccess: recebe 404.
public class ProjectAccess
{
    public required int ProjectId { get; init; }
    public required int UserId { get; init; }
    public required int OwnerId { get; init; }
    public required bool IsMain { get; init; }

    // veio de um template que não deixa criar tarefas (ver Project.TasksLocked)
    public required bool TasksLocked { get; init; }

    // a versão do quadro no momento da consulta
    public required long Version { get; init; }

    // dono ou admin
    public required bool IsAdmin { get; init; }
    public required bool CanInvite { get; init; }

    // todos que participam, com o dono: é pra quem vão os avisos do projeto
    public required IReadOnlyList<int> PeopleIds { get; init; }

    // Keys das colunas em que a pessoa só visualiza
    public required IReadOnlySet<string> BlockedKeys { get; init; }

    public bool IsOwner => OwnerId == UserId;
    public bool IsShared => PeopleIds.Count > 1;
    public IEnumerable<int> OtherPeople => PeopleIds.Where(id => id != UserId);

    public bool CanEdit(string columnKey) => !BlockedKeys.Contains(columnKey);

    public void EnsureCanEdit(string columnKey)
    {
        if (!CanEdit(columnKey)) throw new ForbiddenException("Você só pode visualizar essa coluna.");
    }

    public void EnsureCanCreateTasks()
    {
        if (TasksLocked)
            throw new ForbiddenException("Este projeto está travado: o dono precisa destravar para criar tarefas.");
    }

    public void EnsureCanDeleteTasks()
    {
        if (TasksLocked)
            throw new ForbiddenException("Este projeto está travado: o dono precisa destravar para excluir tarefas.");
    }

    public void EnsureCanEditColumns()
    {
        if (TasksLocked)
            throw new ForbiddenException("Este projeto está travado: o dono precisa destravar para mudar as colunas.");
    }

    public void EnsureAdmin()
    {
        if (!IsAdmin) throw new ForbiddenException("Só o dono e os admins do projeto podem fazer isso.");
    }

    public void EnsureOwner()
    {
        if (!IsOwner) throw new ForbiddenException("Só o dono do projeto pode fazer isso.");
    }

    public void EnsureCanInvite()
    {
        if (!CanInvite) throw new ForbiddenException("Você não tem permissão para convidar pessoas neste projeto.");
    }
}

public static class ProjectAccessQueries
{
    // o acesso da pessoa ao projeto, ou 404 se ela não participa dele
    public static async Task<ProjectAccess> GetAccessAsync(
        this AppDbContext db, int userId, int projectId, string notFound = "Projeto não encontrado.")
    {
        var project = await db.Projects
            .Where(p => p.Id == projectId)
            .Select(p => new
            {
                p.OwnerId,
                p.IsMain,
                p.TasksLocked,
                p.Version,
                Members = db.ProjectMembers
                    .Where(m => m.ProjectId == p.Id)
                    .Select(m => new { m.Id, m.UserId, m.IsAdmin, m.CanInvite })
                    .ToList(),
            })
            .FirstOrDefaultAsync();

        var isOwner = project?.OwnerId == userId;
        var member = project?.Members.FirstOrDefault(m => m.UserId == userId);
        if (project is null || (!isOwner && member is null)) throw new NotFoundException(notFound);

        // dono e admin mexem em tudo: só o membro comum precisa desta consulta
        HashSet<string> blocked = [];
        if (!isOwner && !member!.IsAdmin)
        {
            blocked = await db.MemberBlockedColumns
                .Where(b => b.ProjectMemberId == member.Id)
                .Join(db.Columns, b => b.ColumnId, c => c.Id, (_, c) => c.Key)
                .ToHashSetAsync();
        }

        return new ProjectAccess
        {
            ProjectId = projectId,
            UserId = userId,
            OwnerId = project.OwnerId,
            IsMain = project.IsMain,
            TasksLocked = project.TasksLocked,
            Version = project.Version,
            IsAdmin = isOwner || member!.IsAdmin,
            // o principal é pessoal: ninguém é convidado pra ele
            CanInvite = !project.IsMain && (isOwner || member is { IsAdmin: true, CanInvite: true }),
            PeopleIds = [project.OwnerId, .. project.Members.Select(m => m.UserId)],
            BlockedKeys = blocked,
        };
    }
}
