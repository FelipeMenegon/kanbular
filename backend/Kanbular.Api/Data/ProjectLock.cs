using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Data;

public static class ProjectLock
{
    // Põe em fila quem cuida das PESSOAS do mesmo projeto ao mesmo tempo (dono,
    // permissões, saídas), até o fim da transação. Sem isso, um clique duplo faz a
    // mesma mudança duas vezes e o banco recusa a segunda. O UPDATE não muda nada,
    // só trava a linha. Nas mudanças do QUADRO, quem faz esse papel é o BoardWrite.
    // Precisa de uma transação aberta.
    public static Task LockProjectAsync(this AppDbContext db, int projectId) =>
        db.Projects.Where(p => p.Id == projectId)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.Name, p => p.Name));
}
