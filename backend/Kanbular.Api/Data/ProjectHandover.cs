using Kanbular.Api.Entities;

namespace Kanbular.Api.Data;

public static class ProjectHandover
{
    // Alguém que já participa vira o dono. Quem chama salva, e decide o que
    // acontece com o dono antigo.
    public static void HandOver(this AppDbContext db, Project project, ProjectMember heir)
    {
        project.OwnerId = heir.UserId;
        project.Favorite = heir.Favorite;
        db.ProjectMembers.Remove(heir); // o dono não tem linha de membro
    }
}
