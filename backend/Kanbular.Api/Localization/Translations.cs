namespace Kanbular.Api.Localization;

public record Translation(string En, string Es);

// Do texto em português (como está no código) pro inglês e o espanhol. Os {0} são as partes
// que mudam. O TranslationsTests confere se não falta nem sobra nada.
//
// O tom é o mesmo do site: ver frontend/src/app/shared/i18n/en.ts e es.ts.
public static class Translations
{
    public static readonly IReadOnlyDictionary<string, Translation> All = new Dictionary<string, Translation>
    {
        // ---------- gerais ----------

        ["Algo deu errado no servidor. Tente de novo."] = new(
            "Something went wrong on the server. Try again.",
            "Algo salió mal en el servidor. Inténtalo de nuevo."),
        ["O que você enviou é grande demais."] = new("What you sent is too large.", "Lo que enviaste es demasiado grande."),
        ["Pedido inválido."] = new("Invalid request.", "Solicitud no válida."),
        ["Isso acabou de mudar em outro lugar. Atualize a página e tente de novo."] = new(
            "This just changed somewhere else. Refresh the page and try again.",
            "Esto acaba de cambiar en otro lugar. Actualiza la página e inténtalo de nuevo."),
        ["Muitos pedidos seguidos. Espere um minuto."] = new(
            "Too many requests in a row. Wait a minute.", "Demasiadas solicitudes seguidas. Espera un minuto."),
        ["Conta excluída"] = new("Deleted account", "Cuenta eliminada"),
        ["Usuário"] = new("User", "Usuario"),

        // ---------- o que o filtro não deixa passar ----------

        ["Palavrões não são permitidos {0}."] = new("Swear words aren't allowed {0}.", "No se permiten palabrotas {0}."),
        ["Palavras ofensivas não são permitidas {0}."] = new(
            "Offensive words aren't allowed {0}.", "No se permiten palabras ofensivas {0}."),
        ["Links e e-mails não são permitidos {0}."] = new(
            "Links and emails aren't allowed {0}.", "No se permiten enlaces ni correos {0}."),
        ["Telefone e pedidos de contato não são permitidos {0}."] = new(
            "Phone numbers and requests to get in touch aren't allowed {0}.",
            "No se permiten teléfonos ni solicitudes de contacto {0}."),

        ["no nome"] = new("in the name", "en el nombre"),
        ["no nome público"] = new("in the public name", "en el nombre público"),
        ["nos pronomes"] = new("in the pronouns", "en los pronombres"),
        ["no cargo"] = new("in the job title", "en el cargo"),
        ["no nome do arquivo"] = new("in the file name", "en el nombre del archivo"),
        ["no nome da coluna"] = new("in the column name", "en el nombre de la columna"),
        ["no nome do projeto"] = new("in the project name", "en el nombre del proyecto"),
        ["no título da tarefa"] = new("in the task title", "en el título de la tarea"),
        ["na descrição da tarefa"] = new("in the task description", "en la descripción de la tarea"),
        ["nas etiquetas"] = new("in the labels", "en las etiquetas"),
        ["na checklist"] = new("in the checklist", "en la checklist"),
        ["nos comentários da tarefa"] = new("in the task comments", "en los comentarios de la tarea"),
        ["no título"] = new("in the title", "en el título"),
        ["no resumo"] = new("in the summary", "en el resumen"),
        ["nos comentários"] = new("in comments", "en los comentarios"),

        ["O template"] = new("The template", "La plantilla"),
        ["O comentário"] = new("The comment", "El comentario"),
        ["{0} não foi publicado: {1}."] = new("{0} wasn't published: {1}.", "{0} no se publicó: {1}."),
        ["parece ter {0}"] = new("it seems to contain {0}", "parece contener {0}"),
        ["Pode ter {0} ({1}%)."] = new("May contain {0} ({1}%).", "Puede contener {0} ({1} %)."),
        ["O filtro não respondeu: este conteúdo não foi conferido."] = new(
            "The filter didn't respond: this content wasn't checked.",
            "El filtro no respondió: este contenido no se revisó."),
        ["conteúdo sexual"] = new("sexual content", "contenido sexual"),
        ["conteúdo sexual com menores"] = new("sexual content involving minors", "contenido sexual con menores"),
        ["discurso de ódio"] = new("hate speech", "discurso de odio"),
        ["ódio com ameaça"] = new("hateful threats", "odio con amenazas"),
        ["ofensa a alguém"] = new("an insult to someone", "una ofensa a alguien"),
        ["ameaça a alguém"] = new("a threat to someone", "una amenaza a alguien"),
        ["algo ilegal"] = new("something illegal", "algo ilegal"),
        ["violência ou armas"] = new("violence or weapons", "violencia o armas"),
        ["automutilação"] = new("self-harm", "autolesiones"),
        ["sinais de alguém em risco"] = new("signs of someone at risk", "señales de alguien en riesgo"),
        ["instruções de automutilação"] = new("self-harm instructions", "instrucciones para autolesionarse"),
        ["violência"] = new("violence", "violencia"),
        ["violência explícita"] = new("graphic violence", "violencia explícita"),

        ["Não deu para conferir a imagem agora. Tente de novo em alguns minutos."] = new(
            "We couldn't check the image right now. Try again in a few minutes.",
            "No se pudo revisar la imagen ahora. Inténtalo de nuevo en unos minutos."),
        ["Não deu para abrir essa imagem. Escolha outra."] = new(
            "Couldn't open that image. Choose another one.", "No se pudo abrir esa imagen. Elige otra."),
        ["Essa imagem não é permitida: {0}. Escolha outra."] = new(
            "That image isn't allowed: {0}. Choose another one.", "Esa imagen no está permitida: {0}. Elige otra."),
        ["Esse nome não é permitido: {0}. Escolha outro."] = new(
            "That name isn't allowed: {0}. Choose another one.", "Ese nombre no está permitido: {0}. Elige otro."),

        // ---------- conta ----------

        ["Nome é obrigatório"] = new("Name is required", "El nombre es obligatorio"),
        ["Nome pode ter no máximo {0} caracteres"] = new(
            "Name can have up to {0} characters", "El nombre puede tener como máximo {0} caracteres"),
        ["Email é obrigatório"] = new("Email is required", "El correo es obligatorio"),
        ["Email pode ter no máximo {0} caracteres"] = new(
            "Email can have up to {0} characters", "El correo puede tener como máximo {0} caracteres"),
        ["Email inválido"] = new("Invalid email", "Correo no válido"),
        ["Senha é obrigatória"] = new("Password is required", "La contraseña es obligatoria"),
        ["Senha deve ter pelo menos {0} caracteres"] = new(
            "Password must have at least {0} characters", "La contraseña debe tener al menos {0} caracteres"),
        ["Senha pode ter no máximo {0} caracteres"] = new(
            "Password can have up to {0} characters", "La contraseña puede tener como máximo {0} caracteres"),
        ["Senha precisa ter pelo menos um número"] = new(
            "Password needs at least one number", "La contraseña debe tener al menos un número"),
        ["Senha precisa ter pelo menos um caractere especial"] = new(
            "Password needs at least one special character", "La contraseña debe tener al menos un carácter especial"),
        ["Nome público pode ter no máximo {0} caracteres"] = new(
            "Public name can have up to {0} characters", "El nombre público puede tener como máximo {0} caracteres"),
        ["Pronomes podem ter no máximo {0} caracteres"] = new(
            "Pronouns can have up to {0} characters", "Los pronombres pueden tener como máximo {0} caracteres"),
        ["Cargo pode ter no máximo {0} caracteres"] = new(
            "Job title can have up to {0} characters", "El cargo puede tener como máximo {0} caracteres"),
        ["Cor inválida."] = new("Invalid color.", "Color no válido."),
        ["A foto precisa ser PNG, JPG ou WebP."] = new(
            "The photo must be PNG, JPG or WebP.", "La foto debe ser PNG, JPG o WebP."),
        ["A foto ficou grande demais."] = new("The photo is too large.", "La foto es demasiado grande."),
        ["Não deu para ler essa foto."] = new("Couldn't read that photo.", "No se pudo leer esa foto."),
        ["Foto não encontrada."] = new("Photo not found.", "Foto no encontrada."),
        ["E-mail ou senha incorretos"] = new("Incorrect email or password", "Correo o contraseña incorrectos"),
        ["Esta conta está bloqueada"] = new("This account is blocked", "Esta cuenta está bloqueada"),
        ["Esse email já está cadastrado"] = new("That email is already registered", "Ese correo ya está registrado"),
        ["Os termos mudaram de novo. Atualize a página para ver a versão nova."] = new(
            "The Terms have changed again. Refresh the page to see the new version.",
            "Los Términos cambiaron de nuevo. Actualiza la página para ver la nueva versión."),
        ["Senha incorreta"] = new("Incorrect password", "Contraseña incorrecta"),
        ["Senha atual incorreta"] = new("Incorrect current password", "La contraseña actual es incorrecta"),
        ["Crie uma senha antes de trocar o e-mail"] = new(
            "Create a password before changing your email", "Crea una contraseña antes de cambiar el correo"),
        ["Digite o e-mail da conta para confirmar"] = new(
            "Type the account's email to confirm", "Escribe el correo de la cuenta para confirmar"),
        ["A conta não existe mais."] = new("The account no longer exists.", "La cuenta ya no existe."),
        ["Muitos códigos pedidos. Espere uma hora e tente de novo."] = new(
            "Too many codes requested. Wait an hour and try again.",
            "Demasiados códigos solicitados. Espera una hora e inténtalo de nuevo."),
        ["Esse código não vale mais. Peça outro."] = new(
            "That code is no longer valid. Request another one.", "Ese código ya no es válido. Pide otro."),
        ["Muitos códigos errados. Peça outro."] = new(
            "Too many wrong codes. Request another one.", "Demasiados códigos incorrectos. Pide otro."),
        ["Código incorreto. Confira o e-mail mais recente."] = new(
            "Incorrect code. Check the most recent email.", "Código incorrecto. Revisa el correo más reciente."),
        ["Não deu para enviar o e-mail agora. Tente de novo mais tarde."] = new(
            "Couldn't send the email right now. Try again later.",
            "No se pudo enviar el correo ahora. Inténtalo de nuevo más tarde."),
        ["Confirme o seu e-mail para fazer isso. O aviso está no sino, na aba Sistema."] = new(
            "Confirm your email to do this. The notice is in the bell, on the System tab.",
            "Confirma tu correo para hacer esto. El aviso está en la campana, en la pestaña Sistema."),
        ["Confirme o seu e-mail"] = new("Confirm your email", "Confirma tu correo"),
        ["Digite este código no Kanbular:"] = new("Enter this code in Kanbular:", "Escribe este código en Kanbular:"),
        ["Ele vale por {0} minutos. Não passe para ninguém."] = new(
            "It's valid for {0} minutes. Don't share it with anyone.",
            "Es válido durante {0} minutos. No lo compartas con nadie."),
        ["Não foi você? Pode ignorar este e-mail."] = new(
            "Wasn't you? You can ignore this email.", "¿No fuiste tú? Puedes ignorar este correo."),
        ["{0} é o seu código do Kanbular"] = new("{0} is your Kanbular code", "{0} es tu código de Kanbular"),
        ["Confirme que você não é um robô."] = new("Confirm you're not a robot.", "Confirma que no eres un robot."),
        ["Muitas senhas erradas nesta conta. Espere 15 minutos e tente de novo."] = new(
            "Too many wrong passwords for this account. Wait 15 minutes and try again.",
            "Demasiadas contraseñas incorrectas en esta cuenta. Espera 15 minutos e inténtalo de nuevo."),
        ["Pra encerrar esta sessão, use Sair"] = new(
            "To end this session, use Sign out", "Para cerrar esta sesión, usa Salir"),
        ["Sessão não encontrada"] = new("Session not found", "Sesión no encontrada"),

        // ---------- colaboradores e convites ----------

        ["Digite o código do colaborador"] = new(
            "Enter the collaborator's code", "Escribe el código del colaborador"),
        ["O código tem {0} letras e números, como 7X3Q-9MKA"] = new(
            "The code has {0} letters and numbers, like 7X3Q-9MKA", "El código tiene {0} letras y números, como 7X3Q-9MKA"),
        ["Nenhum usuário com esse código"] = new("No user has that code", "Ningún usuario tiene ese código"),
        ["Esse é o seu próprio código"] = new("That's your own code", "Ese es tu propio código"),
        ["Você e {0} já são colaboradores"] = new(
            "You and {0} are already collaborators", "Tú y {0} ya son colaboradores"),
        ["Você já enviou uma solicitação para {0}"] = new(
            "You've already sent a request to {0}", "Ya le enviaste una solicitud a {0}"),
        ["Solicitação não encontrada"] = new("Request not found", "Solicitud no encontrada"),
        ["Convite não encontrado."] = new("Invite not found.", "Invitación no encontrada."),
        ["O projeto principal é pessoal e não pode ser compartilhado."] = new(
            "The main project is personal and can't be shared.", "El proyecto principal es personal y no se puede compartir."),
        ["Você só pode convidar os seus colaboradores."] = new(
            "You can only invite your collaborators.", "Solo puedes invitar a tus colaboradores."),
        ["Essa pessoa já está no projeto."] = new(
            "That person is already in the project.", "Esa persona ya está en el proyecto."),
        ["Essa pessoa já foi convidada e ainda não respondeu."] = new(
            "That person has already been invited and hasn't replied yet.",
            "Esa persona ya recibió una invitación y todavía no ha respondido."),
        ["Essa pessoa não está no projeto."] = new("That person isn't in the project.", "Esa persona no está en el proyecto."),

        // ---------- projetos e colunas ----------

        ["O nome do projeto é obrigatório."] = new("The project name is required.", "El nombre del proyecto es obligatorio."),
        ["O nome pode ter até {0} caracteres."] = new(
            "The name can have up to {0} characters.", "El nombre puede tener hasta {0} caracteres."),
        ["Estilo inválido."] = new("Invalid style.", "Estilo no válido."),
        ["Projeto não encontrado."] = new("Project not found.", "Proyecto no encontrado."),
        ["Você pode ter até {0} projetos."] = new("You can have up to {0} projects.", "Puedes tener hasta {0} proyectos."),
        ["O projeto principal é pessoal e não pode ser passado."] = new(
            "The main project is personal and can't be transferred.",
            "El proyecto principal es personal y no se puede transferir."),
        ["O projeto principal não pode ser excluído."] = new(
            "The main project can't be deleted.", "El proyecto principal no se puede eliminar."),
        ["O dono não pode sair do próprio projeto."] = new(
            "The owner can't leave their own project.", "El propietario no puede salir de su propio proyecto."),
        ["Você só pode visualizar este projeto."] = new("You can only view this project.", "Solo puedes ver este proyecto."),
        ["Você só pode visualizar essa coluna."] = new("You can only view that column.", "Solo puedes ver esa columna."),
        ["Este projeto veio de um template que não permite criar tarefas."] = new(
            "This project came from a template that doesn't allow creating tasks.",
            "Este proyecto viene de una plantilla que no permite crear tareas."),
        ["Este projeto veio de um template que não permite excluir tarefas."] = new(
            "This project came from a template that doesn't allow deleting tasks.",
            "Este proyecto viene de una plantilla que no permite eliminar tareas."),
        ["Este projeto veio de um template que não permite mudar as colunas."] = new(
            "This project came from a template that doesn't allow changing the columns.",
            "Este proyecto viene de una plantilla que no permite cambiar las columnas."),
        ["Só o dono e os admins do projeto podem fazer isso."] = new(
            "Only the project's owner and admins can do that.",
            "Solo el propietario y los admins del proyecto pueden hacer eso."),
        ["Só o dono do projeto pode fazer isso."] = new(
            "Only the project's owner can do that.", "Solo el propietario del proyecto puede hacer eso."),
        ["Só o dono do projeto pode dar admin."] = new(
            "Only the project's owner can make someone an admin.",
            "Solo el propietario del proyecto puede hacer admin a alguien."),
        ["Só o dono do projeto pode mudar ou remover um admin."] = new(
            "Only the project's owner can change or remove an admin.",
            "Solo el propietario del proyecto puede cambiar o quitar a un admin."),
        ["Você não tem permissão para convidar pessoas neste projeto."] = new(
            "You don't have permission to invite people to this project.",
            "No tienes permiso para invitar a personas a este proyecto."),

        ["O nome da coluna é obrigatório."] = new("The column name is required.", "El nombre de la columna es obligatorio."),
        ["As colunas do projeto principal não podem ser alteradas."] = new(
            "The main project's columns can't be changed.", "Las columnas del proyecto principal no se pueden cambiar."),
        ["As colunas mudaram nesse meio tempo. Tente de novo."] = new(
            "The columns changed in the meantime. Try again.",
            "Las columnas cambiaron mientras tanto. Inténtalo de nuevo."),
        ["Um projeto pode ter até {0} colunas."] = new(
            "A project can have up to {0} columns.", "Un proyecto puede tener hasta {0} columnas."),
        ["O projeto precisa ter pelo menos uma coluna."] = new(
            "The project needs at least one column.", "El proyecto debe tener al menos una columna."),
        ["O projeto não tem colunas."] = new("The project has no columns.", "El proyecto no tiene columnas."),
        ["Coluna de destino inválida."] = new("Invalid destination column.", "Columna de destino no válida."),
        ["Coluna inválida."] = new("Invalid column.", "Columna no válida."),
        ["Coluna não encontrada."] = new("Column not found.", "Columna no encontrada."),
        ["Ordenação inválida."] = new("Invalid sorting.", "Orden no válido."),

        // ---------- tarefas ----------

        ["Task não encontrada."] = new("Task not found.", "Tarea no encontrada."),
        ["O título da tarefa é obrigatório."] = new("The task title is required.", "El título de la tarea es obligatorio."),
        ["O título pode ter até {0} caracteres."] = new(
            "The title can have up to {0} characters.", "El título puede tener hasta {0} caracteres."),
        ["Prioridade inválida."] = new("Invalid priority.", "Prioridad no válida."),
        ["A descrição pode ter até {0} caracteres."] = new(
            "The description can have up to {0} characters.", "La descripción puede tener hasta {0} caracteres."),
        ["Uma tarefa pode ter até {0} etiquetas."] = new(
            "A task can have up to {0} labels.", "Una tarea puede tener hasta {0} etiquetas."),
        ["A etiqueta não pode ficar vazia."] = new("The label can't be empty.", "La etiqueta no puede quedar vacía."),
        ["A etiqueta pode ter até {0} caracteres."] = new(
            "The label can have up to {0} characters.", "La etiqueta puede tener hasta {0} caracteres."),
        ["A checklist pode ter até {0} itens."] = new(
            "The checklist can have up to {0} items.", "La checklist puede tener hasta {0} elementos."),
        ["O item da checklist não pode ficar vazio."] = new(
            "The checklist item can't be empty.", "El elemento de la checklist no puede quedar vacío."),
        ["O item da checklist pode ter até {0} caracteres."] = new(
            "The checklist item can have up to {0} characters.",
            "El elemento de la checklist puede tener hasta {0} caracteres."),
        ["Um projeto pode ter até {0} tarefas."] = new(
            "A project can have up to {0} tasks.", "Un proyecto puede tener hasta {0} tareas."),
        ["Escreva um comentário."] = new("Write a comment.", "Escribe un comentario."),
        ["O comentário pode ter até {0} caracteres."] = new(
            "The comment can have up to {0} characters.", "El comentario puede tener hasta {0} caracteres."),
        ["Uma tarefa pode ter até {0} comentários."] = new(
            "A task can have up to {0} comments.", "Una tarea puede tener hasta {0} comentarios."),
        ["Comentário não encontrado."] = new("Comment not found.", "Comentario no encontrado."),

        // ---------- anexos ----------

        ["Arquivo vazio."] = new("Empty file.", "Archivo vacío."),
        ["O arquivo passa de {0} MB."] = new("The file is larger than {0} MB.", "El archivo supera los {0} MB."),
        ["Tipo de arquivo não permitido."] = new("File type not allowed.", "Tipo de archivo no permitido."),
        ["O conteúdo deste arquivo não é {0}."] = new(
            "The content of this file isn't {0}.", "El contenido de este archivo no es {0}."),
        ["Limite de {0} anexos por tarefa."] = new(
            "Limit of {0} attachments per task.", "Límite de {0} archivos adjuntos por tarea."),
        ["Só imagens podem ir na descrição."] = new(
            "Only images can go in the description.", "Solo se pueden poner imágenes en la descripción."),
        ["Anexo não encontrado."] = new("Attachment not found.", "Archivo adjunto no encontrado."),
        ["Você já usou os {0} MB de arquivos da sua conta. Apague algum para enviar outro."] = new(
            "You've used all {0} MB of file storage in your account. Delete a file to upload another one.",
            "Ya usaste los {0} MB de archivos de tu cuenta. Borra alguno para subir otro."),

        // ---------- Marketplace ----------

        ["Dê um título ao template."] = new("Give the template a title.", "Ponle un título a la plantilla."),
        ["Conte em poucas palavras para que serve o template."] = new(
            "Say in a few words what the template is for.", "Cuenta en pocas palabras para qué sirve la plantilla."),
        ["O resumo pode ter até {0} caracteres."] = new(
            "The summary can have up to {0} characters.", "El resumen puede tener hasta {0} caracteres."),
        ["Categoria inválida."] = new("Invalid category.", "Categoría no válida."),
        ["O template precisa ter pelo menos uma coluna."] = new(
            "The template needs at least one column.", "La plantilla debe tener al menos una columna."),
        ["Um template pode ter até {0} colunas."] = new(
            "A template can have up to {0} columns.", "Una plantilla puede tener hasta {0} columnas."),
        ["Um template pode ter até {0} tarefas."] = new(
            "A template can have up to {0} tasks.", "Una plantilla puede tener hasta {0} tareas."),
        ["A descrição da tarefa pode ter até {0} caracteres."] = new(
            "The task description can have up to {0} characters.",
            "La descripción de la tarea puede tener hasta {0} caracteres."),
        ["Template inválido."] = new("Invalid template.", "Plantilla no válida."),
        ["Template não encontrado."] = new("Template not found.", "Plantilla no encontrada."),
        ["Você pode publicar até {0} templates."] = new(
            "You can publish up to {0} templates.", "Puedes publicar hasta {0} plantillas."),
        ["Você já publicou {0} templates nas últimas 24 horas. Tente de novo mais tarde."] = new(
            "You've already published {0} templates in the last 24 hours. Try again later.",
            "Ya publicaste {0} plantillas en las últimas 24 horas. Inténtalo de nuevo más tarde."),
        ["Você já fez esse comentário."] = new("You've already posted that comment.", "Ya hiciste ese comentario."),
        ["Você já fez {0} comentários nas últimas 24 horas. Tente de novo mais tarde."] = new(
            "You've already posted {0} comments in the last 24 hours. Try again later.",
            "Ya hiciste {0} comentarios en las últimas 24 horas. Inténtalo de nuevo más tarde."),
        ["Escolha o motivo da denúncia."] = new("Choose a reason for the report.", "Elige el motivo de la denuncia."),
        ["Conte o que há de errado."] = new("Tell us what's wrong.", "Cuéntanos qué está mal."),
        ["Os detalhes podem ter até {0} caracteres."] = new(
            "The details can have up to {0} characters.", "Los detalles pueden tener hasta {0} caracteres."),
        ["Os templates do Kanbular não recebem denúncia."] = new(
            "Kanbular's own templates can't be reported.", "Las plantillas de Kanbular no se pueden denunciar."),
        ["Você não pode denunciar o que você mesmo publicou."] = new(
            "You can't report something you published.", "No puedes denunciar lo que publicaste tú."),

        // ---------- os nomes que o próprio Kanbular dá ----------
        // (os mesmos do site, que é quem mostra: ver ColumnRules.StoredName)

        ["Principal"] = new("Main", "Principal"),
        ["Backlog"] = new("Backlog", "Backlog"),
        ["A Fazer"] = new("To Do", "Por hacer"),
        ["Em Andamento"] = new("In Progress", "En curso"),
        ["Concluído"] = new("Done", "Hecho"),

        // ---------- painel ----------

        ["Muitas tentativas. Espere 15 minutos e tente de novo."] = new(
            "Too many attempts. Wait 15 minutes and try again.",
            "Demasiados intentos. Espera 15 minutos e inténtalo de nuevo."),
        ["Esta conta não tem foto."] = new("This account has no photo.", "Esta cuenta no tiene foto."),
        ["Denúncia não encontrada."] = new("Report not found.", "Denuncia no encontrada."),
        ["Esta é a sua conta: mude ela em Configurações."] = new(
            "This is your own account: change it in Settings.", "Esta es tu cuenta: cámbiala en Configuración."),
        ["Conta não encontrada."] = new("Account not found.", "Cuenta no encontrada."),

        // O registro do painel fica gravado em português (ver AdminService.LogEntriesAsync)
        ["Senha errada ao entrar no painel"] = new(
            "Wrong password when signing in to the panel", "Contraseña incorrecta al entrar en el panel"),
        ["Entrou no painel"] = new("Signed in to the panel", "Entró en el panel"),
        ["Trocou o e-mail da conta #{0}"] = new("Changed the email of account #{0}", "Cambió el correo de la cuenta #{0}"),
        ["Editou a conta #{0}"] = new("Edited account #{0}", "Editó la cuenta #{0}"),
        ["Trocou a senha da conta #{0}"] = new(
            "Changed the password of account #{0}", "Cambió la contraseña de la cuenta #{0}"),
        ["Bloqueou a conta #{0}"] = new("Blocked account #{0}", "Bloqueó la cuenta #{0}"),
        ["Desbloqueou a conta #{0}"] = new("Unblocked account #{0}", "Desbloqueó la cuenta #{0}"),
        ["Desconectou a conta #{0}"] = new("Signed out account #{0}", "Desconectó la cuenta #{0}"),
        ["Removeu a foto da conta #{0}"] = new("Removed the photo of account #{0}", "Quitó la foto de la cuenta #{0}"),
        ["Excluiu a conta #{0}"] = new("Deleted account #{0}", "Eliminó la cuenta #{0}"),
        ["Excluiu o projeto #{0} (da conta #{1})"] = new(
            "Deleted project #{0} (from account #{1})", "Eliminó el proyecto #{0} (de la cuenta #{1})"),
        ["Excluiu o template #{0} (da conta #{1})"] = new(
            "Deleted template #{0} (from account #{1})", "Eliminó la plantilla #{0} (de la cuenta #{1})"),
        ["Excluiu o comentário #{0} (da conta #{1}, no template #{2})"] = new(
            "Deleted comment #{0} (from account #{1}, on template #{2})",
            "Eliminó el comentario #{0} (de la cuenta #{1}, en la plantilla #{2})"),
        ["Ignorou a denúncia #{0} (do template #{1})"] = new(
            "Dismissed report #{0} (of template #{1})", "Ignoró la denuncia #{0} (de la plantilla #{1})"),

        // ---------- "Baixar meus dados" ----------

        ["você"] = new("you", "tú"),
        ["a outra pessoa"] = new("the other person", "la otra persona"),
        ["admin"] = new("admin", "admin"),
        ["membro"] = new("member", "miembro"),
    };
}
