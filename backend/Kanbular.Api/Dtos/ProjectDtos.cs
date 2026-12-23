using Kanbular.Api.Entities;

namespace Kanbular.Api.Dtos;

// ---------- o que chega (requests) ----------

public record CreateProjectRequest(string Name, string Color, string Style);
public record UpdateProjectRequest(string Name, string Color, string Style, bool Favorite);

public record CreateColumnRequest(string Name, string Color);
public record UpdateColumnRequest(string Name, string Color);

// PUT /api/projects/5/columns/12/sort  { "sort": "manual" }
public record SortColumnRequest(string Sort);

// PUT /api/projects/5/columns/order  { "columnIds": [14, 12, 13] }: todas as colunas, na ordem nova
public record ReorderColumnsRequest(List<int> ColumnIds);

// PUT /api/projects/5/owner  { "userId": 7 }: passa o projeto pra alguém que já participa
public record TransferProjectRequest(int UserId);

// PUT /api/projects/5/favorite  { "favorite": true }: vale só pra quem pediu
public record FavoriteRequest(bool Favorite);

// PUT /api/projects/5/members/7/permissions: substitui as permissões anteriores.
// BlockedColumnIds: colunas em que a pessoa não pode mexer (vazia = mexe em
// todas). Admin mexe em todas, então a lista é ignorada. CanInvite só vale pra
// admin: membro comum não convida.
public record MemberPermissionsRequest(bool IsAdmin, List<int> BlockedColumnIds, bool CanInvite = false);

// ---------- o que sai (responses) ----------

// O que a API devolve sobre um projeto, do ponto de vista de quem pediu.
//   FromTemplate      criado a partir de um template do Marketplace
//   TasksLocked       veio travado do template: não dá pra criar tarefas nem mudar as colunas
//                     até o dono destravar
//   Role              o papel de quem pediu: "owner", "admin" ou "member"
//   CanInvite         quem pediu pode convidar gente
//   BlockedColumnIds  colunas em que quem pediu só visualiza
//   People            todos do projeto, o dono primeiro
//   Invites           convites sem resposta (só vêm pra quem pode convidar)
public record ProjectResponse(
    int Id,
    string Name,
    string Color,
    string Style,
    bool Favorite,
    DateTime CreatedAt,
    bool IsMain,
    bool FromTemplate,
    bool TasksLocked,
    List<ColumnResponse> Columns,
    string Role,
    bool CanInvite,
    List<int> BlockedColumnIds,
    List<ProjectPersonResponse> People,
    List<PendingInviteResponse> Invites);

public static class ProjectRoles
{
    public const string Owner = "owner";
    public const string Admin = "admin";
    public const string Member = "member";
}

// Uma pessoa do projeto. CanInvite e BlockedColumnIds só vêm pra quem cuida das
// pessoas (dono e admins); os outros não precisam saber das permissões alheias.
public record ProjectPersonResponse(
    int UserId,
    string Name,
    AvatarResponse Avatar,
    string Role,
    DateTime Since,
    bool CanInvite,
    List<int> BlockedColumnIds);

public record ColumnResponse(int Id, int ProjectId, string Key, string Name, string Color, int Position, string Sort)
{
    public static ColumnResponse From(BoardColumn column) =>
        new(column.Id, column.ProjectId, column.Key, column.Name, column.Color, column.Position, column.Sort);
}
