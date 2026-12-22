namespace Kanbular.Api.Dtos;

// GET /api/activities: uma linha do sino
public record ActivityResponse(
    int Id,
    string Type,
    ActivityActor Actor,
    ActivityProject Project,
    ActivityTask Task,
    string? From, // "moved": nome da coluna de onde saiu...
    string? To, // ...e pra onde foi
    string? Priority, // "priority": a nova
    DateTime CreatedAt,
    bool Read);

public record ActivityActor(int Id, string Name, AvatarResponse Avatar);
public record ActivityProject(int Id, string Name, string Color);
public record ActivityTask(int Id, string Title);

// POST /api/activities/read  { "ids": [3, 4] }
public record ReadActivitiesRequest(List<int> Ids);
