using Kanbular.Api.Rules;

namespace Kanbular.Api.Dtos;

// O avatar de alguém, igual ao que a própria pessoa vê no perfil dela.
// Initials: do nome completo (aparecem quando não tem foto).
// Photo: endereço da imagem, ou null. Trocar a foto troca o endereço, então o
// navegador pode guardar cada uma pra sempre (ver PhotosController).
public record AvatarResponse(string Initials, string Color, string? Photo)
{
    public static AvatarResponse From(string name, string color, Guid? photoId) => new(
        AvatarRules.InitialsOf(name),
        color.Length > 0 ? color : AvatarRules.DefaultColor,
        photoId is null ? null : $"/api/photos/{photoId}");
}
