using System.Text.RegularExpressions;
using Kanbular.Api.Data;
using Kanbular.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// imagens coladas na descrição: ficam no texto como [[img:ID]], numa linha só delas
public static partial class InlineImages
{
    [GeneratedRegex(@"^\[\[img:(\d+)\]\]$", RegexOptions.Multiline)]
    private static partial Regex TokenRegex();

    public static List<int> IdsIn(string description) =>
        TokenRegex().Matches(description.Replace("\r", ""))
            .Select(m => int.Parse(m.Groups[1].Value))
            .Distinct()
            .ToList();

    // depois de salvar a descrição: liga à task as imagens novas que estão no texto
    // e apaga as que estavam na task mas foram removidas do texto.
    // ownerId: só liga imagens que a própria pessoa colou (ninguém "pega" a
    // imagem de outro usuário escrevendo [[img:ID]] com o id dela)
    public static async Task SyncAsync(AppDbContext db, TaskItem task, int ownerId)
    {
        var ids = IdsIn(task.Description);

        await db.Attachments
            .Where(a => a.Inline && a.TaskId == null && a.OwnerId == ownerId && ids.Contains(a.Id))
            .ExecuteUpdateAsync(s => s.SetProperty(a => a.TaskId, task.Id));

        await db.Attachments
            .Where(a => a.Inline && a.TaskId == task.Id && !ids.Contains(a.Id))
            .ExecuteDeleteAsync();
    }

    // imagens coladas numa task que nunca foi salva (modal cancelado, aba fechada)
    public static Task DeleteAbandonedAsync(AppDbContext db) =>
        db.Attachments
            .Where(a => a.Inline && a.TaskId == null && a.CreatedAt < DateTime.UtcNow.AddDays(-1))
            .ExecuteDeleteAsync();
}
