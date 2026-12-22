namespace Kanbular.Api.Dtos;

// POST /api/projects/5/invites  { "userId": 7 }: um colaborador de quem convida
public record SendProjectInviteRequest(int UserId);

// GET /api/invites: os convites que eu recebi e ainda não respondi
public record ProjectInviteResponse(
    int Id,
    int ProjectId,
    string ProjectName,
    string Color,
    string Style,
    int InviterId,
    string Inviter,
    AvatarResponse InviterAvatar,
    DateTime CreatedAt);

// um convite que ainda espera resposta, na lista de pessoas do projeto
public record PendingInviteResponse(int Id, int UserId, string Name, AvatarResponse Avatar, DateTime CreatedAt);
