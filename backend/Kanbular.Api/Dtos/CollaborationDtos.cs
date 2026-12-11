namespace Kanbular.Api.Dtos;

// ---------- o que chega (requests) ----------

// POST /api/collaborators/requests: o código de quem a pessoa quer adicionar
// (digitado na barra lateral ou lido do QR code)
public record SendCollabRequest(string Code);

// ---------- o que sai (responses) ----------

// GET e POST /api/collaborators/code: o meu código. O front monta o QR com ele.
public record CollabCodeResponse(string Code);

// GET /api/collaborators/invite/{code}: de quem é o código, pra tela do QR
// perguntar "Enviar solicitação para Ana?" antes de enviar
public record CollabInviteResponse(string Name);

// POST /api/collaborators/requests: pra quem foi o pedido.
// Accepted = true quando essa pessoa já tinha te pedido antes: aí o pedido
// dela é aceito na hora e vocês já viram colaboradores.
public record SendCollabResponse(string Name, bool Accepted);

// uma pessoa nas listas: colaborador, solicitação recebida ou enviada.
// RequestId: o id da solicitação, usado pra aceitar, recusar ou cancelar.
public record CollabPersonResponse(int RequestId, int UserId, string Name, DateTime Since);

// GET /api/collaborators: tudo de uma vez pra montar a barra lateral
public record CollabOverviewResponse(
    List<CollabPersonResponse> Collaborators,
    List<CollabPersonResponse> Received,
    List<CollabPersonResponse> Sent);
