using Kanbular.Api.Entities;

namespace Kanbular.Api.Dtos;

// ---------- o que chega (requests) ----------

public record CreateProjectRequest(string Name, string Color, string Style);
public record UpdateProjectRequest(string Name, string Color, string Style, bool Favorite);

public record CreateColumnRequest(string Name, string Color);
public record UpdateColumnRequest(string Name, string Color);

// PUT /api/projects/5/members/7/permissions: substitui as permissões anteriores.
// BlockedColumnIds: colunas em que a pessoa não pode mexer (vazia = mexe em
// todas). Admin mexe em todas, então a lista é ignorada.
public record MemberPermissionsRequest(bool IsAdmin, List<int> BlockedColumnIds);

// ---------- o que sai (responses) ----------

// o que a API devolve sobre um projeto. Sem o OwnerId: o front só recebe os
// projetos de quem está logado, então não precisa saber de quem são.
public record ProjectResponse(
    int Id,
    string Name,
    string Color,
    string Style,
    bool Favorite,
    DateTime CreatedAt,
    bool IsMain,
    List<ColumnResponse> Columns)
{
    public static ProjectResponse From(Project project) => new(
        project.Id,
        project.Name,
        project.Color,
        project.Style,
        project.Favorite,
        project.CreatedAt,
        project.IsMain,
        project.Columns.OrderBy(c => c.Position).Select(ColumnResponse.From).ToList());
}

public record ColumnResponse(int Id, int ProjectId, string Key, string Name, string Color, int Position)
{
    public static ColumnResponse From(BoardColumn column) =>
        new(column.Id, column.ProjectId, column.Key, column.Name, column.Color, column.Position);
}
