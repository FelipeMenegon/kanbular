using Kanbular.Api.Data;
using Kanbular.Api.Entities;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Tests.Helpers;

// Banco de mentira pros testes dos services: um SQLite que vive só na memória.
// Cada teste cria o seu (using var database = new TestDatabase()), então um
// teste nunca enxerga os dados de outro. O PostgreSQL de verdade nem é tocado.
//
// IDisposable + "using": quando o teste termina, o Dispose fecha a conexão e
// o banco some.
public sealed class TestDatabase : IDisposable
{
    private readonly SqliteConnection _connection;

    public TestDatabase()
    {
        // o banco em memória existe enquanto essa conexão estiver aberta.
        // Foreign Keys=True: o SQLite respeita as ligações entre tabelas (cascata etc.)
        _connection = new SqliteConnection("DataSource=:memory:;Foreign Keys=True");
        _connection.Open();

        // cria as tabelas a partir do AppDbContext (sem rodar as migrations)
        using var db = CreateContext();
        db.Database.EnsureCreated();
    }

    // Um AppDbContext novo apontando pro mesmo banco. Usar um pra preparar e
    // outro pra conferir garante que a conferência lê do banco, não da memória.
    public AppDbContext CreateContext() =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(_connection).Options);

    // projeto precisa de dono: quase todo teste começa criando um usuário
    public async Task<int> AddUserAsync(string email = "ana@kanbular.dev")
    {
        using var db = CreateContext();
        var user = new User { Name = "Ana", Email = email };
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return user.Id;
    }

    public void Dispose() => _connection.Dispose();
}
