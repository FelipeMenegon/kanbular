using System.Globalization;

namespace Kanbular.Api.Localization;

// Os nomes dos arquivos, das pastas e dos campos do "Baixar meus dados" (ver
// DataExportService) em inglês e espanhol, e o texto que explica cada um.
public static class ExportNames
{
    public static string Of(string name) => Language switch
    {
        "en" => All[name].En,
        "es" => All[name].Es,
        _ => name,
    };

    private static string Language => CultureInfo.CurrentUICulture.TwoLetterISOLanguageName;

    private static readonly Dictionary<string, Translation> All = new()
    {
        // arquivos e pastas
        ["LEIA-ME"] = new("README", "LÉEME"),
        ["conta"] = new("account", "cuenta"),
        ["projetos"] = new("projects", "proyectos"),
        ["templates"] = new("templates", "plantillas"),
        ["arquivos"] = new("files", "archivos"),
        ["foto-de-perfil"] = new("profile-photo", "foto-de-perfil"),
        ["meus-dados"] = new("my-data", "mis-datos"),

        // campos
        ["aceitoEm"] = new("acceptedAt", "aceptadoEl"),
        ["anexos"] = new("attachments", "adjuntos"),
        ["autor"] = new("author", "autor"),
        ["cargo"] = new("jobTitle", "cargo"),
        ["categoria"] = new("category", "categoria"),
        ["checklist"] = new("checklist", "checklist"),
        ["codigoDeColaboracao"] = new("collaborationCode", "codigoDeColaboracion"),
        ["colaboradores"] = new("collaborators", "colaboradores"),
        ["colunas"] = new("columns", "columnas"),
        ["comentarios"] = new("comments", "comentarios"),
        ["comentariosEmTarefas"] = new("taskComments", "comentariosEnTareas"),
        ["contaCriadaEm"] = new("accountCreatedAt", "cuentaCreadaEl"),
        ["corDoAvatar"] = new("avatarColor", "colorDelAvatar"),
        ["criadaEm"] = new("createdAt", "creadaEl"),
        ["criadoEm"] = new("createdAt", "creadoEl"),
        ["curtidas"] = new("likes", "meGusta"),
        ["denuncias"] = new("reports", "denuncias"),
        ["descricao"] = new("description", "descripcion"),
        ["detalhes"] = new("details", "detalles"),
        ["dono"] = new("owner", "propietario"),
        ["em"] = new("date", "fecha"),
        ["email"] = new("email", "correo"),
        ["emailConfirmadoEm"] = new("emailConfirmedAt", "correoConfirmadoEl"),
        ["entraComSenha"] = new("signsInWithPassword", "entraConContrasena"),
        ["entrouEm"] = new("joinedAt", "entroEl"),
        ["etiquetas"] = new("labels", "etiquetas"),
        ["feito"] = new("done", "hecho"),
        ["id"] = new("id", "id"),
        ["item"] = new("item", "elemento"),
        ["marketplace"] = new("marketplace", "marketplace"),
        ["motivo"] = new("reason", "motivo"),
        ["navegador"] = new("browser", "navegador"),
        ["nome"] = new("name", "nombre"),
        ["nomePublico"] = new("publicName", "nombrePublico"),
        ["notificacoesGeradas"] = new("notificationsGenerated", "notificacionesGeneradas"),
        ["papel"] = new("role", "rol"),
        ["pedidoEm"] = new("requestedAt", "solicitadoEl"),
        ["pedidoFeitoPor"] = new("requestedBy", "solicitadoPor"),
        ["principal"] = new("main", "principal"),
        ["prioridade"] = new("priority", "prioridad"),
        ["projeto"] = new("project", "proyecto"),
        ["projetosDeOutrasPessoas"] = new("projectsOwnedByOthers", "proyectosDeOtrasPersonas"),
        ["pronomes"] = new("pronouns", "pronombres"),
        ["publicadoEm"] = new("publishedAt", "publicadoEl"),
        ["responsavel"] = new("assignee", "responsable"),
        ["resumo"] = new("summary", "resumen"),
        ["sessoes"] = new("sessions", "sesiones"),
        ["tarefa"] = new("task", "tarea"),
        ["tarefas"] = new("tasks", "tareas"),
        ["tarefasComVoceComoResponsavel"] = new("tasksAssignedToYou", "tareasAsignadasATi"),
        ["template"] = new("template", "plantilla"),
        ["termosAceitos"] = new("termsAccepted", "terminosAceptados"),
        ["texto"] = new("text", "texto"),
        ["tipo"] = new("type", "tipo"),
        ["titulo"] = new("title", "titulo"),
        ["ultimoAcesso"] = new("lastSeen", "ultimoAcceso"),
        ["usados"] = new("used", "usadas"),
        ["versao"] = new("version", "version"),
    };

    public static string ReadMe => Language switch
    {
        "en" => """
            This is a copy of your data on Kanbular.

            account.json    your account details, sessions, collaborators, comments and the notifications you generated
            projects/       one file per project of yours, with its columns, tasks and comments
            templates/      what you published on the Marketplace
            files/          the attachments and images you uploaded

            The .json files open in any text editor. Dates are in UTC.
            Other people's projects aren't included in full, only what you did in them.
            """,
        "es" => """
            Esta es la copia de tus datos en Kanbular.

            cuenta.json     los datos de tu cuenta, sesiones, colaboradores, comentarios y notificaciones que generaste
            proyectos/      un archivo por cada proyecto tuyo, con sus columnas, tareas y comentarios
            plantillas/     lo que publicaste en el Marketplace
            archivos/       los archivos adjuntos y las imágenes que subiste

            Los archivos .json se abren en cualquier editor de texto. Las fechas están en horario UTC.
            Los proyectos de otras personas no se incluyen completos, solo lo que hiciste en ellos.
            """,
        _ => """
            Esta é a cópia dos seus dados no Kanbular.

            conta.json      seu cadastro, sessões, colaboradores, comentários e notificações que você gerou
            projetos/       um arquivo por projeto seu, com as colunas, as tarefas e os comentários
            templates/      o que você publicou no Marketplace
            arquivos/       os anexos e as imagens que você enviou

            Os arquivos .json abrem em qualquer editor de texto. As datas estão no horário UTC.
            Projetos de outras pessoas não entram inteiros, só o que você fez neles.
            """,
    };
}
