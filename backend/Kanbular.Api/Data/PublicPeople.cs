using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Rules;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Data;

// como alguém aparece pros outros
public record PublicPerson(string Name, AvatarResponse Avatar);

public static class PublicPeople
{
    // Id -> nome público e avatar. O Select busca só essas colunas: nunca o hash
    // da senha nem os bytes da foto.
    public static async Task<Dictionary<int, PublicPerson>> ToPublicPeopleAsync(this IQueryable<User> users) =>
        (await users
            .Select(u => new { u.Id, u.Name, u.DisplayName, u.AvatarColor, u.PhotoId })
            .ToListAsync())
        .ToDictionary(
            u => u.Id,
            u => new PublicPerson(
                CollabRules.PublicName(u.Name, u.DisplayName),
                AvatarResponse.From(u.Name, u.AvatarColor, u.PhotoId)));
}
