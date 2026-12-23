using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Data;

public static class PersonLock
{
    // Põe em fila o que a MESMA pessoa faz ao mesmo tempo, até o fim da transação.
    // Sem isso, 20 envios juntos leriam todos "ainda cabe" e passariam do limite.
    // O UPDATE não muda nada: ele só trava a linha dela, como o BoardWrite faz com
    // o projeto. Precisa de uma transação aberta.
    public static Task LockPersonAsync(this AppDbContext db, int userId) =>
        db.Users.Where(u => u.Id == userId)
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.Name, u => u.Name));
}
