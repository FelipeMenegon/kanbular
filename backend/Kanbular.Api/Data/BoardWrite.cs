using Kanbular.Api.Errors;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Kanbular.Api.Data;

// Uma mudança no quadro, do começo ao fim, numa transação só:
//
//   await using var write = await _db.BeginBoardWriteAsync(userId, projectId);
//   ... confere permissão (write.Access) e muda as tasks ...
//   await write.CommitAsync();
//
// O primeiro passo soma 1 na versão do projeto. Isso resolve dois problemas de
// uma vez quando duas pessoas mexem no mesmo quadro ao mesmo tempo:
//   1. o UPDATE trava a linha do projeto até o commit, então as mudanças do
//      MESMO projeto entram em fila (uma não calcula posição em cima da outra);
//      projetos diferentes não esperam ninguém;
//   2. cada mudança ganha um número em ordem, que vai no aviso ao vivo.
//
// Deu erro no meio? O "await using" desfaz tudo, inclusive a versão.
public sealed class BoardWrite : IAsyncDisposable
{
    private readonly AppDbContext _db;
    private readonly IDbContextTransaction _transaction;

    public ProjectAccess Access { get; }
    public long Version => Access.Version;

    internal BoardWrite(AppDbContext db, IDbContextTransaction transaction, ProjectAccess access)
    {
        _db = db;
        _transaction = transaction;
        Access = access;
    }

    public async Task CommitAsync()
    {
        await _db.SaveChangesAsync();
        await _transaction.CommitAsync();

        // o que está na memória do contexto já ficou velho pra próxima mudança
        _db.ChangeTracker.Clear();
    }

    public ValueTask DisposeAsync() => _transaction.DisposeAsync();
}

public static class BoardWrites
{
    public static async Task<BoardWrite> BeginBoardWriteAsync(
        this AppDbContext db, int userId, int projectId, string? notFound = null)
    {
        var transaction = await db.Database.BeginTransactionAsync();
        try
        {
            var found = await db.Projects
                .Where(p => p.Id == projectId)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Version, p => p.Version + 1));
            if (found == 0) throw new NotFoundException(notFound ?? T("Projeto não encontrado."));

            // depois da trava: a permissão lida aqui é a que vale na hora de gravar
            var access = await db.GetAccessAsync(userId, projectId, notFound);
            return new BoardWrite(db, transaction, access);
        }
        catch
        {
            await transaction.DisposeAsync();
            throw;
        }
    }

    // o mesmo, a partir de uma task: descobre o projeto dela (task de outra pessoa dá 404)
    public static async Task<BoardWrite> BeginTaskWriteAsync(
        this AppDbContext db, int userId, int taskId, string notFound)
    {
        var projectId = await db.Tasks.Where(t => t.Id == taskId).Select(t => (int?)t.ProjectId).FirstOrDefaultAsync()
            ?? throw new NotFoundException(notFound);

        return await db.BeginBoardWriteAsync(userId, projectId, notFound);
    }
}
