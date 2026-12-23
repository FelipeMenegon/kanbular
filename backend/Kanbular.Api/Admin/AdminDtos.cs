using Kanbular.Api.Dtos;

namespace Kanbular.Api.Admin;

public record PanelStatus(bool SignedIn);
public record PanelLoginRequest(string? Password);

public record PanelSummary(int Users, int NewUsers, int ActiveUsers, int BlockedUsers, int Projects, int Tasks, int Reports);

// uma página da lista, e quantos existem no total
public record PanelPage<T>(List<T> Items, int Total);

// Avatar: a foto aparece pros outros usuários, e é preciso ver pra moderar
public record PanelUser(
    int Id, string Name, string Email, AvatarResponse Avatar, DateTime CreatedAt, DateTime? LastSeenAt,
    bool Blocked, bool HasPassword, int Projects, int Sessions, bool IsOwner);

public record PanelProject(
    int Id, string Name, bool IsMain, DateTime CreatedAt,
    int OwnerId, string OwnerName, string OwnerEmail, int Tasks, int Members);

public record PanelTemplate(
    int Id, string Title, string Summary, DateTime CreatedAt,
    string OwnerName, string OwnerEmail, int Uses, int Likes, int Comments);

public record PanelComment(
    int Id, string Text, DateTime CreatedAt, string AuthorName, string AuthorEmail, int TemplateId, string TemplateTitle);

// uma denúncia do Marketplace. Comment null = é do template inteiro.
// Author: quem publicou o que foi denunciado. Reporter null = excluiu a conta
public record PanelReport(
    int Id, DateTime CreatedAt, string Reason, string Details, string? Reporter,
    int TemplateId, string TemplateTitle, string TemplateSummary,
    int? CommentId, string? Comment, string Author, string AuthorEmail);

public record PanelLogEntry(int Id, DateTime At, string Action, string Ip);

public record PanelUpdateUserRequest(string? Name, string? Email);
public record PanelBlockRequest(bool Blocked);

// a senha nova aparece uma vez só, pra ser passada pra pessoa
public record PanelNewPassword(string Password);
