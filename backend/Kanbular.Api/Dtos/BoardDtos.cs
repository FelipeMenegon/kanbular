namespace Kanbular.Api.Dtos;

// GET /api/projects/5/board: o quadro inteiro, pra abrir a tela (ou pra
// recomeçar, se algum aviso ao vivo se perdeu)
public record BoardResponse(int ProjectId, long Version, List<ColumnResponse> Columns, List<TaskResponse> Tasks);

// O que mudou no quadro. É a resposta de toda mudança E o aviso ao vivo que os
// outros recebem: os dois lados aplicam a mesma coisa. Só vem o que mudou:
//   Tasks    tasks novas ou editadas, inteiras
//   Moves    tasks que só mudaram de lugar
//   Removed  ids das tasks apagadas (junto com a coluna delas)
//   Columns  todas as colunas, quando alguma mudou (null = nenhuma mudou)
public record BoardEvent(
    int ProjectId,
    long Version,
    List<TaskResponse> Tasks,
    List<TaskPlace> Moves,
    List<int> Removed,
    List<ColumnResponse>? Columns)
{
    public static BoardEvent Of(
        int projectId,
        long version,
        List<TaskResponse>? tasks = null,
        List<TaskPlace>? moves = null,
        List<int>? removed = null,
        List<ColumnResponse>? columns = null) =>
        new(projectId, version, tasks ?? [], moves ?? [], removed ?? [], columns);
}

// onde a task está: a Key da coluna e a posição nela
public record TaskPlace(int Id, string Status, int Position);

// Quem está com o quadro aberto agora. Kind: "drag" (arrastando TaskId), "open"
// (com TaskId aberta) ou null (só olhando).
public record BoardPresence(int ProjectId, List<PresentPerson> People);
public record PresentPerson(int UserId, int? TaskId, string? Kind);

// resposta do JoinBoard: a versão diz se o quadro que o front já tem está em dia
public record BoardJoined(long Version, List<PresentPerson> People);
