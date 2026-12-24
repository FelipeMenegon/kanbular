import type { Dictionary } from './translate';

// Espanhol: do texto em português (como está no código) pra tradução. É espanhol neutro, com "tú" ("Revisa tu conexión").
// Os {pedaços} ficam iguais. "npm run i18n" confere se não falta nem sobra texto.
export const ES: Dictionary = {
  // app.routes.ts
  'Entrar | Kanbular': 'Entrar | Kanbular',
  'Meus Projetos | Kanbular': 'Mis proyectos | Kanbular',
  'Marketplace | Kanbular': 'Marketplace | Kanbular',
  'Novo template | Kanbular': 'Nueva plantilla | Kanbular',
  'Template | Kanbular': 'Plantilla | Kanbular',
  'Editar template | Kanbular': 'Editar plantilla | Kanbular',
  'Estatísticas | Kanbular': 'Estadísticas | Kanbular',
  'Configurações | Kanbular': 'Configuración | Kanbular',
  'Convite | Kanbular': 'Invitación | Kanbular',
  'Termos de Uso e Privacidade | Kanbular': 'Términos de Uso y Privacidad | Kanbular',

  // app.ts
  'Organize suas tarefas em quadros kanban, sozinho ou em equipe. Comece com um quadro pronto do Marketplace.':
    'Organiza tus tareas en tableros kanban, por tu cuenta o en equipo. Empieza con un tablero listo del Marketplace.',

  // auth
  'Informe seu e-mail.': 'Escribe tu correo.',
  'Esse e-mail não parece válido.': 'Ese correo no parece válido.',
  'E-mail longo demais.': 'El correo es demasiado largo.',
  'Informe sua senha.': 'Escribe tu contraseña.',
  'Use no máximo {max} caracteres.': 'Usa como máximo {max} caracteres.',
  'Como podemos te chamar?': '¿Cómo quieres que te llamemos?',
  'Nome longo demais.': 'El nombre es demasiado largo.',
  'Use pelo menos {min} caracteres.': 'Usa al menos {min} caracteres.',
  'Inclua pelo menos um número.': 'Incluye al menos un número.',
  'Inclua pelo menos um caractere especial, como ! @ # ou .':
    'Incluye al menos un carácter especial, como ! @ # o .',
  'Repita a senha.': 'Repite la contraseña.',
  'As senhas não são iguais.': 'Las contraseñas no coinciden.',
  'Seu login também é uma tarefa.': 'Entrar también es una tarea.',
  'Cada etapa do acesso sai do {$START_TAG_STRONG}Backlog{$CLOSE_TAG_STRONG} e anda até {$START_TAG_STRONG}Concluído{$CLOSE_TAG_STRONG}, igual às tarefas dos seus projetos.':
    'Cada paso del acceso sale del {$START_TAG_STRONG}Backlog{$CLOSE_TAG_STRONG} y avanza hasta {$START_TAG_STRONG}Hecho{$CLOSE_TAG_STRONG}, igual que las tareas de tus proyectos.',
  'Ativar tema claro': 'Activar tema claro',
  'Ativar tema escuro': 'Activar tema oscuro',
  'Tema claro': 'Tema claro',
  'Tema escuro': 'Tema oscuro',

  // confirm-email
  'Confirmar e-mail | Kanbular': 'Confirmar correo | Kanbular',
  'Confirme o seu e-mail': 'Confirma tu correo',
  'Digite o código de 6 números que enviamos para {$START_TAG_STRONG}{$INTERPOLATION}{$CLOSE_TAG_STRONG}':
    'Escribe el código de 6 números que enviamos a {$START_TAG_STRONG}{$INTERPOLATION}{$CLOSE_TAG_STRONG}',
  'Código de 6 números': 'Código de 6 números',
  'O código tem 6 números.': 'El código tiene 6 números.',
  Confirmar: 'Confirmar',
  'Confirmando…': 'Confirmando…',
  'E-mail confirmado!': '¡Correo confirmado!',
  'Não chegou? Veja também a caixa de spam.': '¿No llegó? Mira también la carpeta de spam.',
  'Reenviar em {seconds} s': 'Reenviar en {seconds} s',
  'Reenviar código': 'Reenviar código',
  'Trocar e-mail': 'Cambiar correo',

  // invite
  'Abrindo o convite': 'Abriendo la invitación',
  'Colaborar com {$INTERPOLATION}?': '¿Colaborar con {$INTERPOLATION}?',
  'Você abriu o convite de {$START_TAG_STRONG}{$INTERPOLATION}{$CLOSE_TAG_STRONG} (código {$INTERPOLATION_1}). Envie uma solicitação: quando {$INTERPOLATION} aceitar, vocês viram colaboradores.':
    'Abriste la invitación de {$START_TAG_STRONG}{$INTERPOLATION}{$CLOSE_TAG_STRONG} (código {$INTERPOLATION_1}). Envía una solicitud: cuando {$INTERPOLATION} la acepte, podrán colaborar.',
  'Agora não': 'Ahora no',
  'Enviar solicitação': 'Enviar solicitud',
  '{$INTERPOLATION} já tinha te enviado uma solicitação, então vocês já estão conectados.':
    '{$INTERPOLATION} ya te había enviado una solicitud, así que ya hay conexión entre ustedes.',
  'Quando {$INTERPOLATION} aceitar, vocês viram colaboradores.':
    'Cuando {$INTERPOLATION} acepte, podrán colaborar.',
  'Ir para meus projetos': 'Ir a mis proyectos',
  'Convite indisponível': 'Invitación no disponible',
  'O código pode ter sido trocado. Peça um novo para a pessoa.':
    'Puede que el código haya cambiado. Pídele uno nuevo a la persona.',
  'Agora vocês são colaboradores!': '¡Ya pueden colaborar!',
  'Solicitação enviada': 'Solicitud enviada',

  // marketplace
  Marketplace: 'Marketplace',
  'Quadros prontos, do Kanbular e da comunidade':
    'Tableros listos para usar, de Kanbular y de la comunidad',
  'Buscar templates': 'Buscar plantillas',
  'De quem': 'De quién',
  Todos: 'Todas',
  'Meus templates': 'Mis plantillas',
  'Ordenar por': 'Ordenar por',
  Categoria: 'Categoría',
  Todas: 'Todas',
  'Não foi possível carregar os templates': 'No se pudieron cargar las plantillas',
  'Confira sua internet e tente de novo': 'Revisa tu conexión e inténtalo de nuevo',
  'Tentar de novo': 'Reintentar',
  'Carregando templates': 'Cargando plantillas',
  'Nenhum template encontrado': 'No se encontraron plantillas',
  'Tente outra busca ou categoria': 'Prueba con otra búsqueda o categoría',
  'Limpar filtros': 'Borrar filtros',
  'Ainda não há templates': 'Todavía no hay plantillas',
  'Publique o primeiro e ajude alguém a começar': 'Publica la primera y ayuda a alguien a empezar',
  'Criar template': 'Crear plantilla',
  'Carregando…': 'Cargando…',
  'Ver mais templates': 'Ver más plantillas',

  // my-projects
  'Meus Projetos': 'Mis proyectos',
  'Criar novo projeto': 'Crear nuevo proyecto',
  '{count} Projeto': '{count} proyecto',
  '{count} Projetos': '{count} proyectos',
  Favoritos: 'Favoritos',
  Compartilhados: 'Compartidos',
  'Todos os projetos': 'Todos los proyectos',

  // panel
  'Área restrita': 'Área restringida',
  'Digite a senha para continuar': 'Escribe la contraseña para continuar',
  Senha: 'Contraseña',
  Administração: 'Administración',
  'Contas, projetos e Marketplace do Kanbular': 'Cuentas, proyectos y Marketplace de Kanbular',
  Sair: 'Salir',
  Contas: 'Cuentas',
  'Novas em 7 dias': 'Nuevas en 7 días',
  'Ativas em 7 dias': 'Activas en 7 días',
  Bloqueadas: 'Bloqueadas',
  Projetos: 'Proyectos',
  Tarefas: 'Tareas',
  Seções: 'Secciones',
  'Entrando…': 'Entrando…',
  Entrar: 'Entrar',
  'Algo deu errado. Tente de novo.': 'Algo salió mal. Inténtalo de nuevo.',
  Templates: 'Plantillas',
  Comentários: 'Comentarios',
  Denúncias: 'Denuncias',
  Registro: 'Registro',
  'Senha incorreta.': 'Contraseña incorrecta.',

  // settings
  'Corrija os campos destacados em Gerenciar conta antes de salvar.':
    'Corrige los campos marcados en Gestionar cuenta antes de guardar.',
  'Configurações salvas.': 'Configuración guardada.',
  Configurações: 'Configuración',
  'Seções das configurações': 'Secciones de la configuración',
  'Alterações não salvas': 'Cambios sin guardar',
  'Salve ou descarte antes de sair': 'Guárdalos o descártalos antes de salir',
  Descartar: 'Descartar',
  'Salvar alterações': 'Guardar cambios',
  '1 seção alterada': '1 sección modificada',
  '{count} seções alteradas': '{count} secciones modificadas',
  Perfil: 'Perfil',
  'Sua foto, a cor do avatar e as suas preferências':
    'Tu foto, el color del avatar y tus preferencias',
  Aparência: 'Apariencia',
  'Tema claro ou escuro, cor de destaque, idioma e animações':
    'Tema claro u oscuro, color de acento, idioma y animaciones',
  'Menu lateral': 'Menú lateral',
  'Ordem dos itens e atalhos de projetos': 'Orden de los elementos y accesos directos a proyectos',
  'Gerenciar conta': 'Gestionar cuenta',
  'Seus dados, e-mail, senha, cookies e onde você está conectado':
    'Tus datos, correo, contraseña, cookies y dónde tienes la sesión abierta',
  Notificações: 'Notificaciones',
  'O que te avisar sobre os quadros': 'Qué notificarte sobre los tableros',
  Atalhos: 'Atajos',
  'Teclas pra fazer tudo mais rápido': 'Teclas para hacerlo todo más rápido',

  // statistics
  'Revisar layout da home': 'Revisar el diseño de la página de inicio',
  'Corrigir bug no login': 'Corregir error en el inicio de sesión',
  'Escrever testes do carrinho': 'Escribir pruebas del carrito',
  'Atualizar dependências': 'Actualizar dependencias',
  'Ajustar textos do onboarding': 'Ajustar los textos de bienvenida',
  'Criar tela de perfil': 'Crear la pantalla de perfil',
  'Otimizar imagens': 'Optimizar imágenes',
  'Configurar deploy': 'Configurar el despliegue',
  'Documentar API': 'Documentar la API',
  'Melhorar acessibilidade do menu': 'Mejorar la accesibilidad del menú',
  'Planejar campanha de lançamento': 'Planificar la campaña de lanzamiento',
  'Responder feedback dos usuários': 'Responder a los comentarios de los usuarios',
  'Estatísticas do projeto principal': 'Estadísticas del proyecto principal',
  'Filtros das estatísticas': 'Filtros de las estadísticas',
  Período: 'Período',
  'Agrupar por': 'Agrupar por',
  'Só aparece em desenvolvimento': 'Solo aparece en desarrollo',
  'Dados de exemplo': 'Datos de ejemplo',
  'Dados de exemplo: nada disso está nos seus quadros.':
    'Datos de ejemplo: nada de esto está en tus tableros.',
  'Nada pra mostrar ainda': 'Todavía no hay nada que mostrar',
  'Crie e mova tarefas no projeto principal que os gráficos aparecem aqui.':
    'Crea y mueve tareas en el proyecto principal y los gráficos aparecerán aquí.',
  'Ir para o projeto principal': 'Ir al proyecto principal',
  'Entrada e saída': 'Entradas y salidas',
  'Tarefas criadas (entraram) e concluídas (saíram) em cada período. Se entra mais do que sai, o trabalho vai acumulando.':
    'Tareas creadas (entran) y completadas (salen) en cada período. Si entran más de las que salen, el trabajo se acumula.',
  Concluídas: 'Completadas',
  'Quantas tarefas foram concluídas em cada período. A linha tracejada é a média.':
    'Cuántas tareas se completaron en cada período. La línea discontinua es el promedio.',
  'Nenhuma concluída ainda': 'Todavía no hay ninguna completada',
  'Tempo pra concluir': 'Tiempo hasta completar',
  'Quanto tempo as tarefas levaram da criação até a conclusão. A barra mais alta é o tempo mais comum.':
    'Cuánto tardaron las tareas desde que se crearon hasta que se completaron. La barra más alta es el tiempo más común.',
  'Conclua tarefas pra medir': 'Completa tareas para medirlo',
  'Quantidade de tarefas por tempo até concluir':
    'Cantidad de tareas según el tiempo hasta completarlas',
  'Situação agora': 'Situación actual',
  'Como o quadro está hoje. Não muda com o período escolhido.':
    'Cómo está el tablero hoy. No cambia con el período elegido.',
  Colunas: 'Columnas',
  'Tarefas por coluna': 'Tareas por columna',
  'Prioridade das abertas': 'Prioridad de las abiertas',
  'Tarefas abertas por prioridade': 'Tareas abiertas por prioridad',
  'Nenhuma tarefa aberta': 'No hay tareas abiertas',
  'Paradas há mais tempo': 'Las que llevan más tiempo paradas',
  'Tarefas em A Fazer ou Em Andamento que estão há mais tempo sem mudar de coluna. Clique pra abrir.':
    'Tareas en Por hacer o En curso que llevan más tiempo sin cambiar de columna. Haz clic para abrirlas.',
  'Nenhuma tarefa parada': 'No hay tareas paradas',
  'Tarefas abertas há mais tempo': 'Tareas que llevan más tiempo abiertas',
  'Trabalho em aberto': 'Trabajo pendiente',
  'Quantas tarefas estavam esperando ou em andamento em cada dia. Uma faixa que engrossa mostra trabalho acumulando naquela coluna.':
    'Cuántas tareas estaban en espera o en curso cada día. Una franja que se ensancha indica que se acumula trabajo en esa columna.',
  'Nenhuma tarefa aberta no período': 'No hubo tareas abiertas en el período',
  'Tarefas em aberto por coluna ao longo do tempo':
    'Tareas abiertas por columna a lo largo del tiempo',
  'Dia da semana': 'Día de la semana',
  'Em que dias da semana as tarefas são concluídas.':
    'Qué días de la semana se completan las tareas.',
  'Tarefas concluídas por dia da semana': 'Tareas completadas por día de la semana',
  'Tarefas que entraram e foram concluídas por {unit}': 'Tareas añadidas y completadas por {unit}',
  'Tarefas concluídas por {unit}': 'Tareas completadas por {unit}',
  'Melhor dia: {day}': 'Mejor día: {day}',
  '1 mês': '1 mes',
  '3 meses': '3 meses',
  '6 meses': '6 meses',
  '12 meses': '12 meses',
  Semana: 'Semana',
  Mês: 'Mes',
  '{period} (em andamento)': '{period} (en curso)',
  semana: 'semana',
  mês: 'mes',
  Principal: 'Principal',
  '{name} · desde {since} · os outros projetos não entram aqui':
    '{name} · desde el {since} · los demás proyectos no se incluyen aquí',
  Entraram: 'Añadidas',
  '≈ {value} por {unit}': '≈ {value} por {unit}',
  'Tarefas criadas no período. Em média, {value} por {unit}.':
    'Tareas creadas en el período. En promedio, {value} por {unit}.',
  'Tarefas concluídas no período. Em média, {value} por {unit}.':
    'Tareas completadas en el período. En promedio, {value} por {unit}.',
  'Em andamento': 'En curso',
  'De {count} abertas': 'De {count} abiertas',
  'Tarefas em andamento agora, entre todas as que ainda não foram concluídas.':
    'Tareas en curso ahora, entre todas las que aún no se han completado.',
  'Tempo típico': 'Tiempo típico',
  'Sem dados ainda': 'Aún sin datos',
  'Metade das tarefas fica pronta em até {median}, e 85% em até {most} (da criação até a conclusão).':
    'La mitad de las tareas se termina en un máximo de {median}, y el 85 %, en un máximo de {most} (desde que se crean hasta que se completan).',
  'Aparece quando houver tarefas concluídas no período.':
    'Aparece cuando haya tareas completadas en el período.',
  Igual: 'Sin cambios',
  'Entraram {count} a mais do que saíram': 'Entraron {count} más de las que salieron',
  'Saíram {count} a mais do que entraram': 'Salieron {count} más de las que entraron',
  'Entrou o mesmo tanto que saiu': 'Entraron tantas como salieron',
  Saldo: 'Saldo',
  'Média {value}': 'Promedio {value}',
  Tempo: 'Tiempo',
  Dia: 'Día',
  Total: 'Total',
  Tarefa: 'Tarea',
  Coluna: 'Columna',
  Desde: 'Desde',
  'Parada há': 'Lleva parada',
  Grupo: 'Grupo',
  'Coluna {column}': 'Columna {column}',
  'Prioridade {priority} (abertas)': 'Prioridad {priority} (abiertas)',
  Backlog: 'Backlog',
  'A Fazer': 'Por hacer',
  'Em Andamento': 'En curso',
  Concluído: 'Hecho',
  Alta: 'Alta',
  Média: 'Media',
  Baixa: 'Baja',
  Seg: 'Lun',
  Ter: 'Mar',
  Qua: 'Mié',
  Qui: 'Jue',
  Sex: 'Vie',
  Sáb: 'Sáb',
  Dom: 'Dom',
  'Segunda-feira': 'Lunes',
  'Terça-feira': 'Martes',
  'Quarta-feira': 'Miércoles',
  'Quinta-feira': 'Jueves',
  'Sexta-feira': 'Viernes',
  Sábado: 'Sábado',
  Domingo: 'Domingo',
  '{month}/{year}': '{month}/{year}',
  'Semana de {start} a {end}': 'Semana del {start} al {end}',
  '< 1 dia': '< 1 día',
  'Menos de 1 dia': 'Menos de 1 día',
  '1–3 dias': '1–3 días',
  'De 1 a 3 dias': 'De 1 a 3 días',
  '3–7 dias': '3–7 días',
  'De 3 a 7 dias': 'De 3 a 7 días',
  '1–2 sem.': '1–2 sem.',
  'De 1 a 2 semanas': 'De 1 a 2 semanas',
  '2–4 sem.': '2–4 sem.',
  'De 2 a 4 semanas': 'De 2 a 4 semanas',
  '+ 1 mês': '+ 1 mes',
  'Mais de 1 mês': 'Más de 1 mes',
  'Menos de 1 h': 'Menos de 1 h',
  '{count} dia': '{count} día',
  '{count} dias': '{count} días',
  Hoje: 'Hoy',

  // terms
  'Kanbular, página inicial': 'Kanbular, página de inicio',
  'Atualizado em {$INTERPOLATION}': 'Actualizado el {$INTERPOLATION}',
  'Termos de Uso e Política de Privacidade': 'Términos de Uso y Política de Privacidad',
  'Estas regras valem para todo mundo que usa o Kanbular. Leia com atenção: ao criar uma conta ou usar o serviço, você concorda com elas.':
    'Estas reglas se aplican a todas las personas que usan Kanbular. Léelas con atención: al crear una cuenta o usar el servicio, las aceptas.',
  Índice: 'Índice',
  'Nesta página': 'En esta página',
  'Voltar para o Kanbular': 'Volver a Kanbular',
  'Aceitação dos termos': 'Aceptación de los términos',
  Definições: 'Definiciones',
  'Cadastro e elegibilidade': 'Registro y requisitos',
  'Segurança da conta': 'Seguridad de la cuenta',
  'Uso permitido': 'Uso permitido',
  'Seu conteúdo': 'Tu contenido',
  Colaboração: 'Colaboración',
  'Propriedade intelectual': 'Propiedad intelectual',
  'Serviços de terceiros': 'Servicios de terceros',
  'Disponibilidade e mudanças': 'Disponibilidad y cambios',
  'Isenção de garantias': 'Exención de garantías',
  'Limitação de responsabilidade': 'Limitación de responsabilidad',
  Indenização: 'Indemnización',
  'Suspensão e encerramento': 'Suspensión y cierre',
  'Política de Privacidade': 'Política de Privacidad',
  'Cookies e armazenamento': 'Cookies y almacenamiento',
  'Alterações destes termos': 'Cambios en estos términos',
  'Disposições gerais': 'Disposiciones generales',
  'Lei aplicável e foro': 'Ley aplicable y jurisdicción',
  Contato: 'Contacto',

  // shared/config
  'Um filtro automático confere o que você publica no Marketplace, seu nome, suas fotos e os palavrões nos projetos.':
    'Un filtro automático revisa lo que publicas en el Marketplace, tu nombre, tus fotos y las palabrotas en los proyectos.',
  'Para confirmar o seu e-mail, enviamos um código pelo Resend, que recebe o seu endereço.':
    'Para confirmar tu correo, enviamos un código con Resend, que recibe tu dirección.',
  'Esse filtro usa a OpenAI, que recebe também as imagens anexadas nas tarefas. Os textos dos projetos não são enviados.':
    'Ese filtro usa OpenAI, que también recibe las imágenes adjuntas a las tareas. Los textos de los proyectos no se envían.',
  'Quem responde pelos seus dados agora está identificado nos Termos.':
    'Los Términos ahora identifican a la persona responsable de tus datos.',
  'Você pode baixar uma cópia dos seus dados em Configurações › Gerenciar conta.':
    'Puedes descargar una copia de tus datos en Configuración › Gestionar cuenta.',
  'Dá para denunciar templates e comentários do Marketplace.':
    'Puedes denunciar plantillas y comentarios del Marketplace.',
  'O que você coloca no projeto de outra pessoa continua lá se você sair.':
    'Lo que pones en el proyecto de otra persona se queda allí si te vas.',
  'As cópias de segurança são descartadas em até 30 dias.':
    'Las copias de seguridad se descartan en un plazo máximo de 30 días.',
  'Um cookie novo reconhece este navegador e protege o seu login.':
    'Una nueva cookie reconoce este navegador y protege tu inicio de sesión.',

  // shared/models
  '{browser} no {system}': '{browser} en {system}',
  'Navegador desconhecido': 'Navegador desconocido',
  Estatísticas: 'Estadísticas',
  Roxo: 'Morado',
  Azul: 'Azul',
  Turquesa: 'Turquesa',
  Verde: 'Verde',
  Laranja: 'Naranja',
  Rosa: 'Rosa',
  Vermelho: 'Rojo',
  Degradê: 'Degradado',
  'Cor sólida': 'Color sólido',
  Tracejado: 'Discontinuo',
  'Vida pessoal': 'Vida personal',
  Estudos: 'Estudios',
  Trabalho: 'Trabajo',
  Saúde: 'Salud',
  Finanças: 'Finanzas',
  Casa: 'Casa',
  Criatividade: 'Creatividad',
  Outros: 'Otros',
  'Mais usados': 'Más usadas',
  'Mais curtidos': 'Con más me gusta',
  'Mais recentes': 'Más recientes',
  'Ninguém usou ainda': 'Nadie la ha usado todavía',
  '1 pessoa usou': '1 persona la usó',
  '{count} pessoas usaram': '{count} personas la usaron',
  '1 curtida': '1 me gusta',
  '{count} curtidas': '{count} me gusta',
  'É propaganda ou spam': 'Es publicidad o spam',
  'É ofensivo ou discriminatório': 'Es ofensivo o discriminatorio',
  'Tem conteúdo sexual': 'Tiene contenido sexual',
  'Incentiva algo ilegal ou perigoso': 'Incita a algo ilegal o peligroso',
  'Copia o trabalho de outra pessoa': 'Copia el trabajo de otra persona',
  'Mostra dados pessoais de alguém': 'Muestra datos personales de alguien',
  'Outro motivo': 'Otro motivo',

  // shared/services
  '"{name}" não foi anexado. {reason}': '"{name}" no se adjuntó. {reason}',
  'Confira sua internet e tente de novo.': 'Revisa tu conexión e inténtalo de nuevo.',
  'O servidor de login não está disponível agora. Tente de novo daqui a pouco.':
    'El servidor de acceso no está disponible ahora. Inténtalo de nuevo en un momento.',
  'E-mail ou senha incorretos.': 'Correo o contraseña incorrectos.',
  'Não foi possível criar a conta com esses dados.': 'No se pudo crear la cuenta con esos datos.',
  'Muitas tentativas seguidas. Espere um minuto e tente de novo.':
    'Demasiados intentos seguidos. Espera un minuto e inténtalo de nuevo.',
  'Esta conta está bloqueada. Fale com o suporte: {email}':
    'Esta cuenta está bloqueada. Contacta con soporte: {email}',
  'Não conseguimos confirmar que você não é um robô. Tente de novo.':
    'No pudimos confirmar que no eres un robot. Inténtalo de nuevo.',
  'Não foi possível carregar as tarefas': 'No se pudieron cargar las tareas',
  'Não foi possível carregar seu código.': 'No se pudo cargar tu código.',
  'Novo código gerado. O anterior não funciona mais.':
    'Nuevo código generado. El anterior ya no funciona.',
  'Não foi possível gerar um novo código.': 'No se pudo generar un nuevo código.',
  'Não foi possível abrir este convite.': 'No se pudo abrir esta invitación.',
  '{name} já tinha te convidado: agora vocês são colaboradores!':
    '{name} ya te había invitado: ¡ya pueden colaborar!',
  'Solicitação enviada para {name}.': 'Solicitud enviada a {name}.',
  'Não foi possível enviar a solicitação.': 'No se pudo enviar la solicitud.',
  'Agora você e {name} são colaboradores.': 'Ahora tú y {name} pueden colaborar.',
  'Não foi possível aceitar.': 'No se pudo aceptar.',
  'Não foi possível concluir.': 'No se pudo completar la acción.',
  'Você entrou em {project}.': 'Te uniste a {project}.',
  'Não foi possível aceitar o convite.': 'No se pudo aceptar la invitación.',
  'Convite para {project} recusado.': 'Invitación a {project} rechazada.',
  'Não foi possível recusar o convite.': 'No se pudo rechazar la invitación.',
  'Convite enviado para {name}.': 'Invitación enviada a {name}.',
  'Não foi possível enviar o convite.': 'No se pudo enviar la invitación.',
  'Convite para {name} cancelado.': 'Invitación a {name} cancelada.',
  'Não foi possível cancelar o convite.': 'No se pudo cancelar la invitación.',
  'Permissões de {name} atualizadas.': 'Permisos de {name} actualizados.',
  'Não foi possível salvar as permissões.': 'No se pudieron guardar los permisos.',
  '{name} saiu do projeto.': '{name} ya no está en el proyecto.',
  'Não foi possível remover do projeto.': 'No se pudo quitar a la persona del proyecto.',
  '{name} agora é quem cuida de {project}.': 'Ahora {name} se encarga de {project}.',
  'Não foi possível passar o projeto.': 'No se pudo transferir el proyecto.',
  'Você saiu de {project}.': 'Saliste de {project}.',
  'Não foi possível sair do projeto.': 'No se pudo salir del proyecto.',
  'Não foi possível carregar os projetos': 'No se pudieron cargar los proyectos',
  'Você não faz mais parte de {project}': 'Ya no formas parte de {project}',
  'Projeto criado': 'Proyecto creado',
  'Não foi possível criar o projeto': 'No se pudo crear el proyecto',
  'Projeto atualizado': 'Proyecto actualizado',
  'Não foi possível salvar o projeto': 'No se pudo guardar el proyecto',
  'Não foi possível atualizar o projeto': 'No se pudo actualizar el proyecto',
  'Projeto excluído': 'Proyecto eliminado',
  'Não foi possível excluir o projeto': 'No se pudo eliminar el proyecto',
  'Não foi possível abrir a página. Confira sua internet e tente de novo.':
    'No se pudo abrir la página. Revisa tu conexión e inténtalo de nuevo.',
  'Não foi possível carregar as estatísticas': 'No se pudieron cargar las estadísticas',
  'Essa tarefa foi apagada por outra pessoa': 'Otra persona eliminó esta tarea',
  'Este projeto veio de um template que não permite criar tarefas':
    'Este proyecto viene de una plantilla que no permite crear tareas',
  'Você só pode visualizar este projeto': 'Solo puedes ver este proyecto',
  'Crie um projeto antes de adicionar tarefas': 'Crea un proyecto antes de añadir tareas',
  'Não foi possível criar a tarefa': 'No se pudo crear la tarea',
  'Não foi possível salvar a tarefa': 'No se pudo guardar la tarea',
  'Tarefa salva com sucesso': 'Tarea guardada',
  'Tarefa excluída': 'Tarea eliminada',
  'Não foi possível excluir a tarefa': 'No se pudo eliminar la tarea',
  'Não foi possível curtir': 'No se pudo indicar que te gusta',
  'Muitos pedidos seguidos. Espere um minuto e tente de novo':
    'Demasiadas solicitudes seguidas. Espera un minuto e inténtalo de nuevo',

  // shared/utils
  '"{name}": tipo de arquivo não permitido': '"{name}": tipo de archivo no permitido',
  '"{name}" está vazio': '"{name}" está vacío',
  '"{name}" passa de {size}': '"{name}" supera los {size}',
  '{count} arquivos não foram anexados. {reason}': '{count} archivos no se adjuntaron. {reason}',
  imagem: 'imagen',
  agora: 'ahora',

  // account-menu
  'Sua conta': 'Tu cuenta',
  'Trocar conta': 'Cambiar de cuenta',
  'Contas neste navegador': 'Cuentas en este navegador',
  'Nenhuma outra conta entrou neste navegador ainda.':
    'Todavía no ha entrado ninguna otra cuenta en este navegador.',
  'Lembrar contas': 'Recordar cuentas',
  'Guarda nome, e-mail e foto aqui': 'Guarda nombre, correo y foto aquí',
  'Entrar com outra conta': 'Entrar con otra cuenta',
  'Você vai sair desta conta': 'Saldrás de esta cuenta',
  Colaboradores: 'Colaboradores',
  Ajuda: 'Ayuda',
  'Sua conta: {name}': 'Tu cuenta: {name}',
  'Complete seu perfil': 'Completa tu perfil',
  'Entrar como {name} ({email})': 'Entrar como {name} ({email})',

  // board-loader
  'Organizando seu quadro': 'Organizando tu tablero',
  'Carregando tarefas': 'Cargando tareas',

  // collab-code-modal
  'Seu código de colaborador': 'Tu código de colaborador',
  'Seu código': 'Tu código',
  'Clique para copiar': 'Haz clic para copiar',
  ou: 'o',
  'Use o QR code': 'Usa el código QR',
  'Carregando o código': 'Cargando el código',
  'O código e o QR atuais vão parar de funcionar. Gerar um novo?':
    'El código y el QR actuales dejarán de funcionar. ¿Generar uno nuevo?',
  Cancelar: 'Cancelar',
  'Gerar novo': 'Generar nuevo',
  'Gerar novo código': 'Generar nuevo código',
  'Copiar link de convite': 'Copiar enlace de invitación',
  'Copiar link': 'Copiar enlace',
  Pronto: 'Listo',
  'Copiar o código {code}': 'Copiar el código {code}',
  'QR code do convite: {link}': 'Código QR de la invitación: {link}',
  'Código copiado.': 'Código copiado.',
  'Link do convite copiado.': 'Enlace de invitación copiado.',
  'Não foi possível copiar. Selecione e copie manualmente.':
    'No se pudo copiar. Selecciónalo y cópialo manualmente.',

  // collab-panel
  'Adicionar colaborador': 'Añadir colaborador',
  'Adicione um colaborador': 'Añade un colaborador',
  'Código, ex.: 7X3Q-9MKA': 'Código, p. ej., 7X3Q-9MKA',
  'Confira o código: são 8 letras e números.': 'Revisa el código: son 8 letras y números.',
  'Gere um código': 'Generar un código',
  '{count} colaborador': '{count} colaborador',
  '{count} colaboradores': '{count} colaboradores',

  // collaborators-modal
  Fechar: 'Cerrar',
  Opções: 'Opciones',
  Remover: 'Quitar',
  'Remover {$START_TAG_STRONG}{$INTERPOLATION}{$CLOSE_TAG_STRONG} dos seus colaboradores? Vocês também saem dos projetos um do outro.':
    '¿Quitar a {$START_TAG_STRONG}{$INTERPOLATION}{$CLOSE_TAG_STRONG} de tus colaboradores? Cada persona saldrá también de los proyectos de la otra.',
  'Você ainda não tem colaboradores. Mande o seu código pra alguém, ou digite o código da pessoa em "Adicione um colaborador", no menu lateral.':
    'Todavía no tienes colaboradores. Envíale tu código a alguien o escribe el código de la persona en "Añade un colaborador", en el menú lateral.',
  'Solicitações pendentes': 'Solicitudes pendientes',
  'Quer colaborar': 'Quiere colaborar',
  'Pediu em {$INTERPOLATION}': 'Lo pidió el {$INTERPOLATION}',
  Aceitar: 'Aceptar',
  Recusar: 'Rechazar',
  Aguardando: 'Pendiente',
  'Você pediu em {$INTERPOLATION}': 'Lo pediste el {$INTERPOLATION}',
  'Convidar com meu código': 'Invitar con mi código',
  'Colaborador desde': 'Colabora desde',
  'Projetos em comum com {name}': 'Proyectos en común con {name}',
  'Opções de {name}': 'Opciones de {name}',
  'Outros projetos em comum com {name}': 'Otros proyectos en común con {name}',
  'Remover {name}': 'Quitar a {name}',
  'Removendo…': 'Quitando…',
  'Aceitar {name}': 'Aceptar {name}',
  'Recusar {name}': 'Rechazar {name}',
  'Cancelar solicitação para {name}': 'Cancelar solicitud a {name}',
  'Cancelando…': 'Cancelando…',
  '{name} não é mais seu colaborador.': '{name} ya no colabora contigo.',
  'Solicitação de {name} recusada.': 'Solicitud de {name} rechazada.',
  'Solicitação para {name} cancelada.': 'Solicitud a {name} cancelada.',
  '{count} projeto em comum com {name}': '{count} proyecto en común con {name}',
  '{count} projetos em comum com {name}': '{count} proyectos en común con {name}',
  'Seu projeto': 'Tu proyecto',
  'Projeto de {owner}': 'Proyecto de {owner}',

  // header
  'Ir para Meus Projetos': 'Ir a Mis proyectos',
  'Atalho: N': 'Atajo: N',
  'Novo Projeto': 'Nuevo proyecto',
  'Novo Template': 'Nueva plantilla',
  'Nova Tarefa': 'Nueva tarea',

  // menu-bar
  'Menu principal': 'Menú principal',
  Menu: 'Menú',
  'Recolher menu': 'Contraer menú',
  'Atalho {$START_TAG_KBD}M{$CLOSE_TAG_KBD}': 'Atajo {$START_TAG_KBD}M{$CLOSE_TAG_KBD}',
  'Abrir menu': 'Abrir menú',
  Aberto: 'Abierto',
  Recentes: 'Recientes',

  // notifications
  'Receber notificações': 'Recibir notificaciones',
  'Tipo de notificação': 'Tipo de notificación',
  novas: 'nuevas',
  pendentes: 'pendientes',
  Sistema: 'Sistema',
  pendente: 'pendiente',
  'Ordenar solicitações': 'Ordenar solicitudes',
  'Nenhuma solicitação': 'No hay solicitudes',
  'Pedidos de colaboração e convites para projetos aparecem aqui.':
    'Las solicitudes de colaboración y las invitaciones a proyectos aparecen aquí.',
  'Os Termos de Uso mudaram': 'Los Términos de Uso han cambiado',
  'Atualizados em {$INTERPOLATION}': 'Actualizados el {$INTERPOLATION}',
  'Li e concordo': 'He leído y acepto',
  'Ler os Termos': 'Leer los Términos',
  'Confirmar e-mail': 'Confirmar correo',
  'Falta isso para publicar e comentar no Marketplace e convidar pessoas.':
    'Falta esto para publicar y comentar en el Marketplace e invitar a personas.',
  'Nenhum aviso': 'No hay avisos',
  'Mudanças nos Termos de Uso e outros avisos do Kanbular aparecem aqui.':
    'Los cambios en los Términos de Uso y otros avisos de Kanbular aparecen aquí.',
  'Fique por dentro do quadro': 'Mantente al día con el tablero',
  'Ative para ver aqui quando outra pessoa criar, mover ou editar tarefas nos projetos que você participa.':
    'Actívalas para ver aquí cuando otra persona cree, mueva o edite tareas en los proyectos en los que participas.',
  'Ativar notificações': 'Activar notificaciones',
  'Tudo tranquilo por aqui': 'Todo tranquilo por aquí',
  'Quando alguém mexer nos seus quadros, aparece aqui.':
    'Cuando alguien haga cambios en tus tableros, aparecerán aquí.',
  'Filtrar por projeto': 'Filtrar por proyecto',
  'Marcar todas como lidas': 'Marcar todas como leídas',
  para: 'a',
  Nova: 'Nueva',
  'Notificações, 1 nova': 'Notificaciones, 1 nueva',
  'Notificações, {count} novas': 'Notificaciones, {count} nuevas',
  Desativar: 'Desactivar',
  Ativar: 'Activar',
  'Mais recentes primeiro': 'Más recientes primero',
  'Mais antigas primeiro': 'Más antiguas primero',
  'quer colaborar com você': 'quiere colaborar contigo',
  'convidou você para': 'te invitó a',
  criou: 'creó',
  moveu: 'movió',
  editou: 'editó',
  'mudou a prioridade de': 'cambió la prioridad de',
  'anexou um arquivo em': 'adjuntó un archivo a',
  'escolheu o responsável de': 'eligió al responsable de',
  'comentou em': 'comentó en',
  excluiu: 'eliminó',
  Ontem: 'Ayer',
  Anteriores: 'Anteriores',
  'Obrigado! Você aceitou os novos Termos.': '¡Gracias! Aceptaste los nuevos Términos.',

  // search
  'Abrir busca': 'Abrir búsqueda',
  'Fechar busca': 'Cerrar búsqueda',
  'Limpar busca': 'Borrar búsqueda',
  'Resultados da busca': 'Resultados de la búsqueda',
  '{$START_TAG_KBD}↑{$CLOSE_TAG_KBD}{$START_TAG_KBD}↓{$CLOSE_TAG_KBD} navegar {$START_TAG_KBD}↵{$CLOSE_TAG_KBD} abrir {$START_TAG_KBD}esc{$CLOSE_TAG_KBD} fechar':
    '{$START_TAG_KBD}↑{$CLOSE_TAG_KBD}{$START_TAG_KBD}↓{$CLOSE_TAG_KBD} navegar {$START_TAG_KBD}↵{$CLOSE_TAG_KBD} abrir {$START_TAG_KBD}esc{$CLOSE_TAG_KBD} cerrar',
  'Procurando…': 'Buscando…',
  'Não foi possível procurar as tarefas': 'No se pudieron buscar las tareas',
  'Nenhuma tarefa ou projeto encontrado para {$START_TAG_STRONG}"{$INTERPOLATION}"{$CLOSE_TAG_STRONG}':
    'No se encontraron tareas ni proyectos para {$START_TAG_STRONG}"{$INTERPOLATION}"{$CLOSE_TAG_STRONG}',
  'Procurar em todos os projetos...': 'Buscar en todos los proyectos...',
  'Procurar tarefas e projetos...': 'Buscar tareas y proyectos...',
  'Procurar projetos e tarefas de todos os projetos':
    'Buscar proyectos y tareas de todos los proyectos',
  'Procurar tarefas e projetos': 'Buscar tareas y proyectos',
  '{count} projeto encontrado': '{count} proyecto encontrado',
  '{count} projetos encontrados': '{count} proyectos encontrados',
  Projeto: 'Proyecto',
  '{count} tarefa encontrada em todos os projetos':
    '{count} tarea encontrada en todos los proyectos',
  '{count} tarefas encontradas em todos os projetos':
    '{count} tareas encontradas en todos los proyectos',
  '{count} tarefa encontrada': '{count} tarea encontrada',
  '{count} tarefas encontradas': '{count} tareas encontradas',
  '+{count} tarefa nos projetos': '+{count} tarea en los proyectos',
  '+{count} tarefas nos projetos': '+{count} tareas en los proyectos',
  '+{count} tarefa no quadro': '+{count} tarea en el tablero',
  '+{count} tarefas no quadro': '+{count} tareas en el tablero',

  // toast
  'Fechar notificação': 'Cerrar notificación',

  // marketplace/template-detail
  'Carregando template': 'Cargando plantilla',
  'Prévia do quadro': 'Vista previa del tablero',
  'Template não encontrado': 'Plantilla no encontrada',
  'Quem publicou pode ter excluído': 'Puede que quien la publicó la haya eliminado',
  'Ver outros templates': 'Ver otras plantillas',
  'Não foi possível carregar o template': 'No se pudo cargar la plantilla',
  Editar: 'Editar',
  Excluir: 'Eliminar',
  Denunciar: 'Denunciar',
  'Você pode criar tarefas e mudar as colunas': 'Puedes crear tareas y cambiar las columnas',
  'Quem usa move e edita as tarefas, mas não cria novas. Na sua cópia, tudo é liberado':
    'Quien la usa mueve y edita las tareas, pero no crea nuevas. En tu copia no hay restricciones',
  'Você move e edita as tarefas, mas não cria novas nem muda as colunas':
    'Puedes mover y editar las tareas, pero no crear nuevas ni cambiar las columnas',
  'Excluir template': 'Eliminar plantilla',
  'Ele sai do Marketplace com as curtidas. Quem já usou continua com a própria cópia.':
    'Desaparece del Marketplace junto con sus me gusta. Quien ya la usó conserva su propia copia.',
  'Publicado por você': 'Publicada por ti',
  'Por {name}': 'De {name}',
  'Criando…': 'Creando…',
  'Usar template': 'Usar plantilla',
  'Curtir. {likes}': 'Me gusta. {likes}',
  '{project} já está em Meus Projetos': '{project} ya está en Mis proyectos',
  'Não foi possível usar o template': 'No se pudo usar la plantilla',
  'Template excluído': 'Plantilla eliminada',
  'Não foi possível excluir o template': 'No se pudo eliminar la plantilla',

  // marketplace/template-editor
  'Dê um título ao template': 'Ponle un título a la plantilla',
  'Conte em poucas palavras para que serve': 'Cuenta en pocas palabras para qué sirve',
  'Escolha uma categoria': 'Elige una categoría',
  'O template precisa ter pelo menos uma coluna': 'La plantilla debe tener al menos una columna',
  'Dê um nome a todas as colunas': 'Ponles nombre a todas las columnas',
  'Adicione pelo menos uma tarefa': 'Añade al menos una tarea',
  'Um template pode ter até {max} tarefas': 'Una plantilla puede tener hasta {max} tareas',
  'Carregando template…': 'Cargando plantilla…',
  'Publicando…': 'Publicando…',
  Título: 'Título',
  'Ex: Kanban para começar a mudar de vida': 'Ej.: Kanban para empezar a cambiar de vida',
  'Resumo {$START_SMALL_TEXT}{$INTERPOLATION}/{$INTERPOLATION_1}{$CLOSE_SMALL_TEXT}':
    'Resumen {$START_SMALL_TEXT}{$INTERPOLATION}/{$INTERPOLATION_1}{$CLOSE_SMALL_TEXT}',
  'Para quem é e como ajuda': 'Para quién es y cómo ayuda',
  'Permitir criar novas tarefas': 'Permitir crear tareas nuevas',
  'Desligado, quem usa só move e edita as tarefas que vieram, e as colunas ficam fixas':
    'Si está desactivado, quien la usa solo mueve y edita las tareas incluidas, y las columnas quedan fijas',
  Quadro: 'Tablero',
  'Arraste as tarefas para mudar a ordem. Clique em uma para escrever os detalhes':
    'Arrastra las tareas para cambiar el orden. Haz clic en una para escribir los detalles',
  'Adicionar coluna': 'Añadir columna',
  'Nome da coluna': 'Nombre de la columna',
  'Mover para a esquerda': 'Mover a la izquierda',
  'Mover para a direita': 'Mover a la derecha',
  'Título da tarefa': 'Título de la tarea',
  'Título da nova tarefa. Enter adiciona': 'Título de la nueva tarea. Enter la añade',
  'Adicionar tarefa': 'Añadir tarea',
  'Excluir coluna': 'Eliminar columna',
  'Sair sem publicar?': '¿Salir sin publicar?',
  'O que você mudou aqui será perdido': 'Se perderá lo que cambiaste aquí',
  'editor|Sair': 'Salir',
  'Voltar ao template': 'Volver a la plantilla',
  'Novo template': 'Nueva plantilla',
  'Editar template': 'Editar plantilla',
  'Monte um quadro para a comunidade usar': 'Arma un tablero para que lo use la comunidad',
  'Quem já usou continua com a cópia como estava': 'Quien ya la usó conserva su copia como estaba',
  Publicar: 'Publicar',
  'Título do template': 'Título de la plantilla',
  'O template já tem {count} colunas': 'La plantilla ya tiene {count} columnas',
  'Coluna sem nome': 'Columna sin nombre',
  'Mover coluna {name} para a esquerda': 'Mover la columna {name} a la izquierda',
  'Mover coluna {name} para a direita': 'Mover la columna {name} a la derecha',
  'O template precisa ter uma coluna': 'La plantilla debe tener una columna',
  'Excluir coluna {name}': 'Eliminar la columna {name}',
  'Editar tarefa {title}': 'Editar la tarea {title}',
  'O template já tem {count} tarefas': 'La plantilla ya tiene {count} tareas',
  'A tarefa dela sai do template junto.': 'Su tarea también saldrá de la plantilla.',
  'As {count} tarefas dela saem do template junto.':
    'Sus {count} tareas también saldrán de la plantilla.',
  'Template publicado': 'Plantilla publicada',
  'Template atualizado': 'Plantilla actualizada',
  'Não foi possível publicar o template': 'No se pudo publicar la plantilla',

  // panel/components
  'Buscar por texto, autor ou número': 'Buscar por texto, autor o número',
  'Buscar comentários': 'Buscar comentarios',
  'No template {$INTERPOLATION}': 'En la plantilla {$INTERPOLATION}',
  'Excluir o comentário': 'Eliminar el comentario',
  Páginas: 'Páginas',
  Anterior: 'Anterior',
  'Página {$INTERPOLATION} de {$INTERPOLATION_1}': 'Página {$INTERPOLATION} de {$INTERPOLATION_1}',
  Próxima: 'Siguiente',
  'Excluir comentário': 'Eliminar comentario',
  'Excluir para sempre': 'Eliminar para siempre',
  '{count} comentário': '{count} comentario',
  '{count} comentários': '{count} comentarios',
  'Excluir comentário de {name}': 'Eliminar el comentario de {name}',
  'Nenhum comentário encontrado.': 'No se encontraron comentarios.',
  'De {name}': 'De {name}',
  'Comentário excluído': 'Comentario eliminado',
  'IP {$INTERPOLATION}': 'IP {$INTERPOLATION}',
  desconhecido: 'desconocida',
  'Nada por aqui ainda.': 'Todavía no hay nada por aquí.',
  'Buscar por projeto, dono ou número': 'Buscar por proyecto, propietario o número',
  'Buscar projetos': 'Buscar proyectos',
  'Criado em {$INTERPOLATION}': 'Creado el {$INTERPOLATION}',
  'Excluir projeto': 'Eliminar proyecto',
  'Apaga o projeto ({$INTERPOLATION}) para todos. Não dá para desfazer.':
    'Borra el proyecto ({$INTERPOLATION}) para todos. No se puede deshacer.',
  '{count} projeto': '{count} proyecto',
  '{count} projetos': '{count} proyectos',
  '{count} tarefa': '{count} tarea',
  '{count} tarefas': '{count} tareas',
  '{count} convidado': '{count} invitado',
  '{count} convidados': '{count} invitados',
  'O principal só sai junto com a conta': 'El principal solo se elimina junto con la cuenta',
  'Excluir o projeto': 'Eliminar el proyecto',
  'Excluir {name}': 'Eliminar {name}',
  'Nenhum projeto encontrado.': 'No se encontraron proyectos.',
  '{name}, de {owner}': '{name}, de {owner}',
  'O filtro pediu para conferir': 'El filtro pidió una revisión',
  'Buscar por template, autor ou número': 'Buscar por plantilla, autor o número',
  'Buscar denúncias': 'Buscar denuncias',
  'Ignorar a denúncia': 'Ignorar la denuncia',
  'Excluir o que foi denunciado': 'Eliminar lo que se denunció',
  '{count} denúncia': '{count} denuncia',
  '{count} denúncias': '{count} denuncias',
  'Template de {author}': 'Plantilla de {author}',
  'Comentário de {author}': 'Comentario de {author}',
  'Por filtro automático': 'Por el filtro automático',
  'Por uma conta excluída': 'Por una cuenta eliminada',
  'Ignorar a denúncia {id}': 'Ignorar la denuncia {id}',
  'Excluir o que a denúncia {id} aponta': 'Eliminar lo que señala la denuncia {id}',
  'Nenhuma denúncia esperando.': 'No hay denuncias pendientes.',
  'Denúncia ignorada': 'Denuncia ignorada',
  'Buscar por template, dono ou número': 'Buscar por plantilla, propietario o número',
  'Publicado em {$INTERPOLATION}': 'Publicada el {$INTERPOLATION}',
  'Excluir o template': 'Eliminar la plantilla',
  'Sai do Marketplace com as curtidas e os comentários. As cópias já feitas continuam.':
    'Desaparece del Marketplace junto con los me gusta y los comentarios. Las copias ya hechas se conservan.',
  '{count} template': '{count} plantilla',
  '{count} templates': '{count} plantillas',
  '{count} uso': '{count} uso',
  '{count} usos': '{count} usos',
  '{count} curtida': '{count} me gusta',
  'Excluir {title}': 'Eliminar {title}',
  'Nenhum template encontrado.': 'No se encontraron plantillas.',
  '{title}, de {owner}': '{title}, de {owner}',
  'Buscar por nome, e-mail ou número': 'Buscar por nombre, correo o número',
  'Buscar contas': 'Buscar cuentas',
  Você: 'Tú',
  Bloqueada: 'Bloqueada',
  'Criada em {$INTERPOLATION}': 'Creada el {$INTERPOLATION}',
  'Editar nome e e-mail': 'Editar nombre y correo',
  'Trocar a senha': 'Cambiar la contraseña',
  'Desconectar de todos os aparelhos': 'Desconectar de todos los dispositivos',
  'Remover a foto': 'Quitar la foto',
  'Excluir a conta': 'Eliminar la cuenta',
  'Editar conta': 'Editar cuenta',
  Salvar: 'Guardar',
  Nome: 'Nombre',
  'E-mail': 'Correo',
  'Trocar o e-mail desconecta a pessoa. Ela entra de novo com o e-mail novo.':
    'Cambiar el correo desconecta a la persona. Tendrá que entrar de nuevo con el correo nuevo.',
  'Senha trocada': 'Contraseña cambiada',
  Copiar: 'Copiar',
  'Ela não aparece de novo. Passe para a pessoa e peça para trocar em Configurações.':
    'No se volverá a mostrar. Dásela a la persona y pídele que la cambie en Configuración.',
  'Gerar senha nova': 'Generar contraseña nueva',
  'A senha atual para de funcionar e a pessoa sai de todos os aparelhos.':
    'La contraseña actual deja de funcionar y se cierra la sesión de la persona en todos los dispositivos.',
  Desconectar: 'Desconectar',
  'A pessoa sai de todos os aparelhos, mas pode entrar de novo.':
    'Se cierra la sesión de la persona en todos los dispositivos, pero puede volver a entrar.',
  'Remover foto': 'Quitar foto',
  'A foto é apagada de vez e as iniciais voltam no lugar. A pessoa pode colocar outra: para impedir, bloqueie a conta.':
    'La foto se borra definitivamente y en su lugar vuelven las iniciales. La persona puede poner otra: para impedirlo, bloquea la cuenta.',
  'Excluir conta': 'Eliminar cuenta',
  'Apaga a conta e tudo que é dela ({$INTERPOLATION}), inclusive para quem participa. Não dá para desfazer.':
    'Borra la cuenta y todo lo que le pertenece ({$INTERPOLATION}), también para quienes participan. No se puede deshacer.',
  'Digite o e-mail da conta para confirmar': 'Escribe el correo de la cuenta para confirmar',
  '{count} conta': '{count} cuenta',
  '{count} contas': '{count} cuentas',
  'Vista em {date}': 'Última actividad: {date}',
  'Sem sessão aberta': 'Sin sesión abierta',
  'Editar {name}': 'Editar {name}',
  'Trocar a senha de {name}': 'Cambiar la contraseña de {name}',
  'Desconectar {name}': 'Desconectar a {name}',
  'Remover a foto de {name}': 'Quitar la foto de {name}',
  Desbloquear: 'Desbloquear',
  Bloquear: 'Bloquear',
  'Desbloquear {name}': 'Desbloquear a {name}',
  'Bloquear {name}': 'Bloquear a {name}',
  'Nenhuma conta encontrada.': 'No se encontraron cuentas.',
  'Desbloquear conta': 'Desbloquear cuenta',
  'Bloquear conta': 'Bloquear cuenta',
  'A pessoa volta a poder entrar.': 'La persona podrá volver a entrar.',
  'A pessoa sai na hora e não consegue mais entrar. Nada dela é apagado.':
    'La sesión de la persona se cierra al instante y ya no podrá entrar. No se borra nada suyo.',
  'Conta salva': 'Cuenta guardada',
  'Pessoa desconectada': 'Persona desconectada',
  'Foto removida': 'Foto eliminada',
  'Conta desbloqueada': 'Cuenta desbloqueada',
  'Conta bloqueada': 'Cuenta bloqueada',
  'Conta excluída': 'Cuenta eliminada',
  'Senha copiada': 'Contraseña copiada',
  'Não deu para copiar. Selecione a senha e copie.':
    'No se pudo copiar. Selecciona la contraseña y cópiala.',

  // shared/components/cover-picker
  Cor: 'Color',
  Estilo: 'Estilo',

  // auth/components/auth-board
  'Preencher seus dados': 'Completar tus datos',
  'ACESSO-1': 'ACCESO-1',
  'Carregar Informações': 'Cargar tu cuenta',
  'ACESSO-2': 'ACCESO-2',
  'Abrir seus quadros': 'Abrir tus tableros',
  'ACESSO-3': 'ACCESO-3',

  // auth/components/auth-form
  'Prioridade alta': 'Prioridad alta',
  'Criar sua conta': 'Crea tu cuenta',
  'Comece a organizar seus projetos em poucos segundos.':
    'Empieza a organizar tus proyectos en pocos segundos.',
  'Entrar no Kanbular': 'Entrar en Kanbular',
  'Que bom te ver de novo. Seus quadros estão esperando.':
    'Qué bueno verte de nuevo. Tus tableros te esperan.',
  'Entrar ou criar conta': 'Entrar o crear una cuenta',
  'Criar conta': 'Crear cuenta',
  'Pelo menos {$INTERPOLATION} caracteres, com número e caractere especial.':
    'Al menos {$INTERPOLATION} caracteres, con un número y un carácter especial.',
  'Repita a senha': 'Repite la contraseña',
  'Continuar com o Google': 'Continuar con Google',
  'Ao criar uma conta, você concorda com os {$START_LINK}Termos de Uso{$CLOSE_LINK} e a {$START_LINK_1}Política de Privacidade{$CLOSE_LINK} do Kanbular.':
    'Al crear una cuenta, aceptas los {$START_LINK}Términos de Uso{$CLOSE_LINK} y la {$START_LINK_1}Política de Privacidad{$CLOSE_LINK} de Kanbular.',
  'Ao continuar com o Google, você concorda com os {$START_LINK}Termos de Uso{$CLOSE_LINK} e a {$START_LINK_1}Política de Privacidade{$CLOSE_LINK} do Kanbular.':
    'Al continuar con Google, aceptas los {$START_LINK}Términos de Uso{$CLOSE_LINK} y la {$START_LINK_1}Política de Privacidad{$CLOSE_LINK} de Kanbular.',
  'Esconder senha': 'Ocultar contraseña',
  'Mostrar senha': 'Mostrar contraseña',
  'Criando conta…': 'Creando cuenta…',
  'Enviando seus dados…': 'Enviando tus datos…',
  'Abrindo seus quadros…': 'Abriendo tus tableros…',
  'Tudo certo. Entrando…': 'Todo listo. Entrando…',
  'O login com Google ainda não foi configurado no servidor.':
    'El inicio de sesión con Google todavía no está configurado en el servidor.',
  'Não foi possível entrar com o Google. Tente de novo.':
    'No se pudo entrar con Google. Inténtalo de nuevo.',
  'Confirme que você não é um robô e tente de novo.':
    'Confirma que no eres un robot e inténtalo de nuevo.',

  // home/components/attachment-chip
  'Abrir {name}': 'Abrir {name}',

  // home/components/checklist-editor
  'Itens feitos': 'Elementos completados',
  'Adicionar um item': 'Añadir un elemento',
  'Adicionar um item à checklist': 'Añadir un elemento a la checklist',
  'Nenhum item': 'Sin elementos',
  'Feito: {text}': 'Hecho: {text}',
  'Item {number}': 'Elemento {number}',
  'Tirar {text}': 'Quitar {text}',

  // home/components/description-editor
  'Limite de {max} imagens na descrição': 'Límite de {max} imágenes en la descripción',
  'Remover imagem': 'Quitar imagen',

  // home/components/kanban
  'Este template veio travado: dá para mover e editar as tarefas, mas não criar novas nem mudar as colunas':
    'Esta plantilla está bloqueada: puedes mover y editar las tareas, pero no crear nuevas ni cambiar las columnas',
  'Só modificar': 'Solo modificar',
  'Nome da nova coluna': 'Nombre de la nueva columna',
  Adicionar: 'Añadir',
  'Clique para renomear': 'Haz clic para cambiar el nombre',
  'Só visualiza': 'Solo lectura',
  'Você não pode mexer nas tarefas desta coluna': 'No puedes modificar las tareas de esta columna',
  'Opções da coluna': 'Opciones de la columna',
  'Ordenar tarefas': 'Ordenar tareas',
  'As colunas do projeto principal são fixas. Crie outro projeto pra personalizar.':
    'Las columnas del proyecto principal son fijas. Crea otro proyecto para personalizarlas.',
  'Excluir a coluna {$START_TAG_STRONG}{$INTERPOLATION}{$CLOSE_TAG_STRONG}?':
    '¿Eliminar la columna {$START_TAG_STRONG}{$INTERPOLATION}{$CLOSE_TAG_STRONG}?',
  'O que fazer com as tarefas': 'Qué hacer con las tareas',
  'Mover tarefas': 'Mover tareas',
  'Apagar tarefas': 'Borrar tareas',
  'Nenhum projeto': 'Ningún proyecto',
  'Aqui agora: {names}': 'Aquí ahora: {names}',
  'Renomear coluna {name}': 'Cambiar el nombre de la columna {name}',
  'A tarefa vai para': 'La tarea irá a',
  'As {count} tarefas vão para': 'Las {count} tareas irán a',
  'A tarefa será apagada junto, com os anexos. Não dá pra desfazer.':
    'También se borrará la tarea, con sus archivos adjuntos. No se puede deshacer.',
  'As {count} tarefas serão apagadas junto, com os anexos. Não dá pra desfazer.':
    'También se borrarán las {count} tareas, con sus archivos adjuntos. No se puede deshacer.',
  'As criadas por último no topo': 'Las últimas creadas, arriba',
  'Mais antigas': 'Más antiguas',
  'As criadas primeiro no topo': 'Las primeras creadas, arriba',
  Manual: 'Manual',
  'Na ordem em que você arrastou': 'En el orden en que las arrastraste',
  'Não foi possível mover a tarefa': 'No se pudo mover la tarea',
  'Não foi possível mudar a ordenação': 'No se pudo cambiar el orden',
  'Não foi possível alterar a coluna': 'No se pudo modificar la columna',
  'Não foi possível mover a coluna': 'No se pudo mover la columna',
  'Coluna excluída': 'Columna eliminada',
  'Não foi possível excluir a coluna': 'No se pudo eliminar la columna',
  'Não foi possível criar a coluna': 'No se pudo crear la columna',
  'Mover para': 'Mover a',
  Mover: 'Mover',
  'Mover {title}': 'Mover {title}',
  'Está aqui': 'Está aquí',
  'Tarefa movida para {column}': 'Tarea movida a {column}',
  'Nenhuma tarefa nesta coluna': 'No hay tareas en esta columna',
  'Colunas do quadro': 'Columnas del tablero',
  'Trocar de projeto': 'Cambiar de proyecto',

  // home/components/label-editor
  Etiquetas: 'Etiquetas',
  'Nova etiqueta': 'Nueva etiqueta',
  Nenhuma: 'Ninguna',
  'Tirar a etiqueta {label}': 'Quitar la etiqueta {label}',

  // home/components/modaltask
  'Descartar tarefa?': '¿Descartar la tarea?',
  'O que você escreveu ainda não foi salvo.': 'Lo que escribiste todavía no se ha guardado.',
  'Nova tarefa': 'Nueva tarea',
  'Adicione uma tarefa em {$INTERPOLATION}': 'Añade una tarea a {$INTERPOLATION}',
  'Ex: Arrumar a cama...': 'Ej.: Hacer la cama...',
  'Descrição {$START_SMALL_TEXT}(Opcional){$CLOSE_SMALL_TEXT}':
    'Descripción {$START_SMALL_TEXT}(Opcional){$CLOSE_SMALL_TEXT}',
  Descrição: 'Descripción',
  'Detalhes, links ou próximos passos...': 'Detalles, enlaces o próximos pasos...',
  'Anexar arquivo': 'Adjuntar archivo',
  'PDF, Word, Excel, Imagens... até {$INTERPOLATION}':
    'PDF, Word, Excel, imágenes... hasta {$INTERPOLATION}',
  Prioridade: 'Prioridad',
  Responsável: 'Responsable',
  Ninguém: 'Nadie',
  'Criar tarefa': 'Crear tarea',
  'Limite de {max} anexos por tarefa': 'Límite de {max} archivos adjuntos por tarea',

  // home/components/task
  'Itens feitos da checklist': 'Elementos completados de la checklist',
  'Checklist:': 'Checklist:',
  '{name} está movendo': '{name} la está moviendo',
  '{name} está vendo': '{name} la está viendo',
  'Responsável: {name}': 'Responsable: {name}',

  // home/components/task-comments
  'Nenhum comentário': 'No hay comentarios',
  'Escreva um comentário...': 'Escribe un comentario...',
  'Escreva um comentário': 'Escribe un comentario',
  'Excluir o comentário de {name}': 'Eliminar el comentario de {name}',
  'Enviando…': 'Enviando…',
  Comentar: 'Comentar',
  'Não foi possível carregar os comentários': 'No se pudieron cargar los comentarios',
  'Não foi possível enviar o comentário': 'No se pudo enviar el comentario',
  'Excluir este comentário?': '¿Eliminar este comentario?',
  'Não foi possível excluir o comentário': 'No se pudo eliminar el comentario',

  // home/components/taskdetail
  'Descartar alterações?': '¿Descartar los cambios?',
  'O que você mudou nesta tarefa ainda não foi salvo.':
    'Lo que cambiaste en esta tarea todavía no se ha guardado.',
  'Excluir tarefa?': '¿Eliminar la tarea?',
  'Os anexos e os comentários vão junto. Não dá para desfazer.':
    'También se eliminarán los archivos adjuntos y los comentarios. No se puede deshacer.',
  'Tarefa #{$INTERPOLATION}': 'Tarea #{$INTERPOLATION}',
  '{$INTERPOLATION} também está aqui': '{$INTERPOLATION} también está aquí',
  'Excluir tarefa': 'Eliminar tarea',
  'Outra pessoa mudou {$INTERPOLATION} enquanto você editava. Se salvar, fica o seu.':
    'Otra persona cambió {$INTERPOLATION} mientras editabas. Si guardas, se queda tu versión.',
  'Usar o dela': 'Usar la suya',
  'O título não pode ficar vazio.': 'El título no puede quedar vacío.',
  'Anexos {$START_TAG_SPAN}{$INTERPOLATION}/{$INTERPOLATION_1}{$CLOSE_TAG_SPAN}':
    'Adjuntos {$START_TAG_SPAN}{$INTERPOLATION}/{$INTERPOLATION_1}{$CLOSE_TAG_SPAN}',
  Anexar: 'Adjuntar',
  Checklist: 'Checklist',
  'PDF, Word, Excel, imagens...': 'PDF, Word, Excel, imágenes...',
  'Criar checklist': 'Crear checklist',
  'Até {$INTERPOLATION} arquivos de {$INTERPOLATION_1}':
    'Hasta {$INTERPOLATION} archivos de {$INTERPOLATION_1}',
  Status: 'Estado',
  'Você só pode visualizar as tarefas desta coluna': 'Solo puedes ver las tareas de esta columna',
  'Sem descrição': 'Sin descripción',
  'Adicionar descrição': 'Añadir descripción',
  'Enviando {count} arquivo...': 'Subiendo {count} archivo...',
  'Enviando {count} arquivos...': 'Subiendo {count} archivos...',
  'Salvando…': 'Guardando…',
  'o título': 'el título',
  'a descrição': 'la descripción',
  'a prioridade': 'la prioridad',
  'a coluna': 'la columna',
  'o responsável': 'el responsable',
  'as etiquetas': 'las etiquetas',
  'a checklist': 'la checklist',
  'Não foi possível carregar os anexos': 'No se pudieron cargar los archivos adjuntos',
  'Remover o anexo "{name}"?': '¿Eliminar el archivo adjunto "{name}"?',
  'Anexo removido': 'Archivo adjunto eliminado',
  'Não foi possível remover o anexo': 'No se pudo eliminar el archivo adjunto',

  // marketplace/components/official-badge
  Oficial: 'Oficial',

  // marketplace/components/report-dialog
  'Qual é o problema?': '¿Cuál es el problema?',
  'Detalhes {$START_SMALL_TEXT}{$INTERPOLATION}{$CLOSE_SMALL_TEXT}':
    'Detalles {$START_SMALL_TEXT}{$INTERPOLATION}{$CLOSE_SMALL_TEXT}',
  'Quem publicou não fica sabendo que foi você.': 'Quien lo publicó no sabrá que fuiste tú.',
  'Denunciar template': 'Denunciar plantilla',
  'Denunciar comentário': 'Denunciar comentario',
  '(Conte o que aconteceu)': '(Cuéntanos qué pasó)',
  '(Opcional)': '(Opcional)',
  'Denúncia enviada. Vamos analisar': 'Denuncia enviada. La revisaremos',
  'Não foi possível enviar a denúncia': 'No se pudo enviar la denuncia',

  // marketplace/components/task-dialog
  'Editar tarefa': 'Editar tarea',
  'Quem usar o template recebe a tarefa assim': 'Quien use la plantilla recibirá la tarea así',
  'Explique o passo, dê dicas ou links': 'Explica el paso, da consejos o enlaces',

  // marketplace/components/template-board
  'Nenhuma tarefa': 'No hay tareas',

  // marketplace/components/template-card
  'Quem usa move e edita as tarefas, mas não cria novas':
    'Quien la usa mueve y edita las tareas, pero no crea nuevas',
  '{title}, de {name}': '{title}, de {name}',
  Descurtir: 'Ya no me gusta',
  Curtir: 'Me gusta',
  'Curtir {title}. {likes}': 'Me gusta {title}. {likes}',

  // marketplace/components/template-comments
  'Conte o que achou ou como você usa': 'Cuenta qué te parece o cómo la usas',
  'Confirmar exclusão': 'Confirmar eliminación',
  'Carregando comentários': 'Cargando comentarios',
  'Não foi possível carregar os comentários.': 'No se pudieron cargar los comentarios.',
  'Ninguém comentou ainda': 'Nadie ha comentado todavía',
  'Ver mais comentários': 'Ver más comentarios',
  'Denunciar comentário de {name}': 'Denunciar el comentario de {name}',
  'Não foi possível comentar': 'No se pudo comentar',

  // my-projects/components/new-project-modal
  'Nome do projeto': 'Nombre del proyecto',
  'Ex: Mudança de apartamento...': 'Ej.: Mudanza de apartamento...',
  'Editar projeto': 'Editar proyecto',
  'Novo projeto': 'Nuevo proyecto',
  'O nome e a capa são os mesmos para todos': 'El nombre y la portada son los mismos para todos',
  'Crie um quadro para organizar suas tarefas': 'Crea un tablero para organizar tus tareas',
  'Criar projeto': 'Crear proyecto',

  // my-projects/components/project-card
  'Convidar pessoas': 'Invitar a personas',
  'Excluir {$START_TAG_STRONG}{$INTERPOLATION}{$CLOSE_TAG_STRONG}?':
    '¿Eliminar {$START_TAG_STRONG}{$INTERPOLATION}{$CLOSE_TAG_STRONG}?',
  'Abrir projeto {name}': 'Abrir el proyecto {name}',
  'Editar projeto {name}': 'Editar el proyecto {name}',
  'Excluir projeto {name}': 'Eliminar el proyecto {name}',
  'Remover dos favoritos': 'Quitar de favoritos',
  Favoritar: 'Añadir a favoritos',
  'Favoritar {name}': 'Añadir {name} a favoritos',
  'Compartilhado com {names}': 'Compartido con {names}',
  'Ver colaboradores de {name}: {names}': 'Ver colaboradores de {name}: {names}',
  'Convidar pessoas para {name}': 'Invitar a personas a {name}',

  // my-projects/components/project-members-modal
  'Permissões de': 'Permisos de',
  'Tornar admin': 'Hacer admin',
  'Mexe em tudo, edita permissões e remove pessoas.':
    'Puede cambiarlo todo, editar permisos y quitar a personas.',
  'Pode convidar pessoas': 'Puede invitar a personas',
  'Chama os colaboradores dele para este projeto.':
    'Puede traer a sus colaboradores a este proyecto.',
  'A pessoa recebe o convite no sino e entra quando aceitar.':
    'La persona recibe la invitación en la campana y entra cuando acepta.',
  'Todos os seus colaboradores já estão no projeto ou foram convidados.':
    'Todos tus colaboradores ya están en el proyecto o han sido invitados.',
  'Você ainda não tem colaboradores. Mande o seu código para alguém e, quando a pessoa aceitar, convide ela aqui.':
    'Todavía no tienes colaboradores. Envíale tu código a alguien y, cuando la persona acepte, invítala aquí.',
  'Você deixa de ver o quadro. Para voltar, alguém do projeto precisa te convidar de novo.':
    'Dejarás de ver el tablero. Para volver, alguien del proyecto tiene que invitarte de nuevo.',
  '{$INTERPOLATION} passa a cuidar de {$START_TAG_STRONG}{$INTERPOLATION_1}{$CLOSE_TAG_STRONG}. Você continua no projeto como admin, mas só o novo dono pode excluir ou passar o projeto de novo.':
    '{$INTERPOLATION} se encargará de {$START_TAG_STRONG}{$INTERPOLATION_1}{$CLOSE_TAG_STRONG}. Seguirás en el proyecto como admin, pero solo el nuevo propietario podrá eliminarlo o transferirlo de nuevo.',
  '{$INTERPOLATION} sai de {$START_TAG_STRONG}{$INTERPOLATION_1}{$CLOSE_TAG_STRONG}, mas vocês continuam colaboradores.':
    '{$INTERPOLATION} saldrá de {$START_TAG_STRONG}{$INTERPOLATION_1}{$CLOSE_TAG_STRONG}, pero seguirán siendo colaboradores.',
  'Meu código': 'Mi código',
  'Sair do projeto': 'Salir del proyecto',
  '(Você)': '(Tú)',
  'Editar permissões': 'Editar permisos',
  'Tornar dono': 'Hacer propietario',
  'Remover do projeto': 'Quitar del proyecto',
  Convidar: 'Invitar',
  '{count} Pessoa': '{count} persona',
  '{count} Pessoas': '{count} personas',
  'Liberar todas': 'Permitir todas',
  'Bloquear todas': 'Bloquear todas',
  'Convidar {name}': 'Invitar a {name}',
  Voltar: 'Volver',
  'Passando…': 'Transfiriendo…',
  'Passar projeto': 'Transferir proyecto',
  'Cancelar convite de {name}': 'Cancelar invitación a {name}',
  Dono: 'Propietario',
  Admin: 'Admin',
  'Remover {name}?': '¿Quitar a {name}?',
  'Passar o projeto para {name}?': '¿Transferir el proyecto a {name}?',
  'Sair de {project}?': '¿Salir de {project}?',
  'Colaboradores de {project}': 'Colaboradores de {project}',
  'Admin, pode convidar pessoas': 'Admin, puede invitar a personas',
  'Mexe em todas as colunas': 'Puede editar todas las columnas',
  'No projeto desde {date}': 'En el proyecto desde el {date}',
  'Convite enviado em {date}': 'Invitación enviada el {date}',
  'Mexe em {free} de {total} colunas': 'Puede editar {free} de {total} columnas',

  // settings/components/account-settings
  'Foto de perfil': 'Foto de perfil',
  'PNG, JPG ou WebP de até 5 MB. Sem foto, aparecem suas iniciais.':
    'PNG, JPG o WebP de hasta 5 MB. Sin foto, aparecen tus iniciales.',
  'Cor do avatar': 'Color del avatar',
  'Usada quando não tem foto.': 'Se usa cuando no hay foto.',
  'Suas preferências': 'Tus preferencias',
  Exportar: 'Exportar',
  'Baixa um arquivo .json com as configurações desta página.':
    'Descarga un archivo .json con la configuración de esta página.',
  Importar: 'Importar',
  'Carrega um arquivo exportado. Nada muda até você salvar.':
    'Carga un archivo exportado. Nada cambia hasta que guardes.',
  'Restaurar padrões': 'Restaurar valores predeterminados',
  'Tema e idioma do sistema, roxo, menu aberto e notificações desligadas. Seu perfil fica.':
    'Tema e idioma del sistema, morado, menú abierto y notificaciones desactivadas. Tu perfil se conserva.',
  Restaurar: 'Restaurar',
  'Seu perfil fica no servidor, e seus colaboradores veem a mesma foto e cor. As preferências desta página ficam só neste navegador.':
    'Tu perfil se guarda en el servidor y tus colaboradores ven la misma foto y el mismo color. Las preferencias de esta página se guardan solo en este navegador.',
  'Prévia do perfil': 'Vista previa del perfil',
  Prévia: 'Vista previa',
  '{$START_TAG_STRONG}{$INTERPOLATION}{$CLOSE_TAG_STRONG} moveu {$START_TAG_STRONG}Tela de login{$CLOSE_TAG_STRONG} para {$START_TAG_SPAN}Concluído{$CLOSE_TAG_SPAN}{$START_SMALL_TEXT}Agora{$CLOSE_SMALL_TEXT}':
    '{$START_TAG_STRONG}{$INTERPOLATION}{$CLOSE_TAG_STRONG} movió {$START_TAG_STRONG}Pantalla de acceso{$CLOSE_TAG_STRONG} a {$START_TAG_SPAN}Hecho{$CLOSE_TAG_SPAN}{$START_SMALL_TEXT}Ahora{$CLOSE_SMALL_TEXT}',
  'Trocar foto': 'Cambiar foto',
  'Enviar foto': 'Subir foto',
  'Seu nome': 'Tu nombre',
  'Seu cargo': 'Tu cargo',
  'Escolha uma imagem (PNG, JPG ou WebP).': 'Elige una imagen (PNG, JPG o WebP).',
  'A imagem passa de 5 MB. Escolha uma menor.': 'La imagen supera los 5 MB. Elige una más pequeña.',
  'Não deu pra abrir essa imagem. Tente outra.': 'No se pudo abrir esa imagen. Prueba con otra.',
  'Configurações carregadas. Confira e salve pra aplicar.':
    'Configuración cargada. Revísala y guarda para aplicarla.',
  'Esse arquivo não é uma exportação do Kanbular.':
    'Ese archivo no es una exportación de Kanbular.',
  'Padrões carregados. Salve pra aplicar ou descarte pra voltar.':
    'Valores predeterminados cargados. Guarda para aplicarlos o descarta para volver.',

  // settings/components/app-preview
  Buscar: 'Buscar',
  roxo: 'morado',
  azul: 'azul',
  turquesa: 'turquesa',
  verde: 'verde',
  laranja: 'naranja',
  rosa: 'rosa',
  vermelho: 'rojo',
  'A fazer': 'Por hacer',
  Fazendo: 'En curso',
  'Meu quadro': 'Mi tablero',
  'Prévia do Kanbular no tema {theme}, destaque {accent}, menu {menu}.':
    'Vista previa de Kanbular con tema {theme}, acento {accent} y menú {menu}.',
  escuro: 'oscuro',
  claro: 'claro',
  recolhido: 'contraído',
  aberto: 'abierto',

  // settings/components/appearance-settings
  Tema: 'Tema',
  'Veja na prévia como fica antes de salvar.':
    'Mira en la vista previa cómo queda antes de guardar.',
  'Cor de destaque': 'Color de acento',
  'Usada nos botões, no item ativo do menu e no foco dos campos.':
    'Se usa en los botones, en el elemento activo del menú y en el foco de los campos.',
  Idioma: 'Idioma',
  'No automático, o Kanbular usa o idioma do seu sistema. Trocar recarrega a página ao salvar.':
    'En Automático, Kanbular usa el idioma de tu sistema. Al cambiarlo, la página se recarga cuando guardas.',
  Movimento: 'Movimiento',
  'Reduzir animações': 'Reducir animaciones',
  'Tira as transições do menu, dos modais e a bolha ao trocar de tema.':
    'Quita las transiciones del menú y de las ventanas, y la burbuja al cambiar de tema.',
  'No modo Sistema o Kanbular troca sozinho quando o seu computador muda de tema. Agora ele está no {$INTERPOLATION}.':
    'En el modo Sistema, Kanbular cambia solo cuando tu dispositivo cambia de tema. Ahora está en {$INTERPOLATION}.',
  'A prévia usa os seus projetos de verdade no menu.':
    'La vista previa usa tus proyectos reales en el menú.',
  Claro: 'Claro',
  'Fundo branco': 'Fondo blanco',
  Escuro: 'Oscuro',
  'Fundo preto, cansa menos à noite': 'Fondo negro, cansa menos la vista de noche',
  'Segue o seu computador': 'Usa el tema de tu dispositivo',
  Automático: 'Automático',

  // settings/components/manage-account-settings
  'Dados pessoais': 'Datos personales',
  'Nome completo': 'Nombre completo',
  'Ex.: Ana Clara Souza': 'Ej.: Ana Clara García',
  'Pronomes {$START_TAG_SPAN}(opcional){$CLOSE_TAG_SPAN}':
    'Pronombres {$START_TAG_SPAN}(opcional){$CLOSE_TAG_SPAN}',
  'Ex.: ela/dela': 'Ej.: ella',
  'Nome público {$START_TAG_SPAN}(opcional){$CLOSE_TAG_SPAN}':
    'Nombre público {$START_TAG_SPAN}(opcional){$CLOSE_TAG_SPAN}',
  'Cargo {$START_TAG_SPAN}(opcional){$CLOSE_TAG_SPAN}':
    'Cargo {$START_TAG_SPAN}(opcional){$CLOSE_TAG_SPAN}',
  'Ex.: Desenvolvedora front-end': 'Ej.: Desarrolladora front-end',
  'E-mail e senha': 'Correo y contraseña',
  Alterar: 'Cambiar',
  'Novo e-mail': 'Nuevo correo',
  'Sua senha': 'Tu contraseña',
  'Depois da troca, você entra com o novo e-mail. O login com Google continua ligado ao e-mail da conta Google.':
    'Después del cambio, entras con el nuevo correo. El inicio de sesión con Google sigue vinculado al correo de tu cuenta de Google.',
  'Trocar a senha encerra as sessões nos outros lugares.':
    'Cambiar la contraseña cierra las sesiones en los demás lugares.',
  'Trocar senha': 'Cambiar contraseña',
  'Sua senha antiga deixou de valer': 'Tu contraseña anterior ya no es válida',
  'O Google acabou de confirmar que este e-mail é seu. Como a senha era de antes disso, ela foi removida e os outros aparelhos saíram da conta. Crie outra se quiser entrar também com e-mail e senha.':
    'Google acaba de confirmar que este correo es tuyo. Como la contraseña era anterior, se eliminó y se cerró la sesión en los demás dispositivos. Crea otra si también quieres entrar con correo y contraseña.',
  'Você entra com o Google': 'Entras con Google',
  'Sua conta ainda não tem senha. Crie uma para entrar também com e-mail e senha, e para poder trocar o e-mail.':
    'Tu cuenta todavía no tiene contraseña. Crea una para entrar también con correo y contraseña, y para poder cambiar el correo.',
  'Criar senha': 'Crear contraseña',
  'Senha atual': 'Contraseña actual',
  'Nova senha': 'Nueva contraseña',
  'Pelo menos {$INTERPOLATION} caracteres, um número e um caractere especial.':
    'Al menos {$INTERPOLATION} caracteres, un número y un carácter especial.',
  'Repita a nova senha': 'Repite la nueva contraseña',
  'Mostrar senhas': 'Mostrar contraseñas',
  'Onde você está conectado': 'Dónde tienes la sesión abierta',
  'Sair de todos os outros': 'Salir de todos los demás',
  'Este navegador': 'Este navegador',
  '{$INTERPOLATION} · entrou em {$INTERPOLATION_1}':
    '{$INTERPOLATION} · sesión iniciada el {$INTERPOLATION_1}',
  'Carregando sessões…': 'Cargando sesiones…',
  'Sessão {$START_TAG_SPAN}Essencial{$CLOSE_TAG_SPAN}':
    'Sesión {$START_TAG_SPAN}Esencial{$CLOSE_TAG_SPAN}',
  'Cookie que mantém você logado. Some ao sair ou depois de 7 dias sem uso.':
    'Cookie que mantiene tu sesión abierta. Desaparece al salir o después de 7 días sin uso.',
  'Sempre ligado': 'Siempre activado',
  'Navegador conhecido {$START_TAG_SPAN}Essencial{$CLOSE_TAG_SPAN}':
    'Navegador conocido {$START_TAG_SPAN}Esencial{$CLOSE_TAG_SPAN}',
  'Cookie que lembra por 1 ano que você já entrou por aqui. Se alguém errar a sua senha em outro lugar, você continua conseguindo entrar.':
    'Cookie que recuerda durante 1 año que ya entraste desde aquí. Si alguien se equivoca con tu contraseña en otro lugar, tú podrás seguir entrando.',
  'Login com Google {$START_TAG_SPAN}Essencial{$CLOSE_TAG_SPAN}':
    'Inicio de sesión con Google {$START_TAG_SPAN}Esencial{$CLOSE_TAG_SPAN}',
  'Cookie de passagem: só existe por até 5 minutos, durante o login com o Google.':
    'Cookie temporal: solo existe durante un máximo de 5 minutos, mientras entras con Google.',
  'Preferências {$START_TAG_SPAN}Essencial{$CLOSE_TAG_SPAN}':
    'Preferencias {$START_TAG_SPAN}Esencial{$CLOSE_TAG_SPAN}',
  'Tema, idioma, menu e notificações, guardados neste navegador.':
    'Tema, idioma, menú y notificaciones, guardados en este navegador.',
  'Guarda nome, e-mail e foto de quem entrou aqui, para aparecer em Trocar conta. Nunca guarda senhas. Desligar apaga a lista.':
    'Guarda el nombre, el correo y la foto de quienes entraron aquí, para mostrarlos en Cambiar de cuenta. Nunca guarda contraseñas. Al desactivarlo se borra la lista.',
  'Baixar meus dados': 'Descargar mis datos',
  'Um arquivo .zip com o seu perfil, projetos, tarefas, comentários, templates e anexos.':
    'Un archivo .zip con tu perfil, proyectos, tareas, comentarios, plantillas y archivos adjuntos.',
  Baixar: 'Descargar',
  'Excluir minha conta': 'Eliminar mi cuenta',
  'Um projeto compartilhado passa para outro participante. Os que são só seus são apagados.':
    'Un proyecto compartido pasa a otro participante. Los que son solo tuyos se borran.',
  'Depois de confirmar, seus dados são apagados na hora e você volta para a tela de entrar.':
    'Al confirmar, tus datos se borran al instante y vuelves a la pantalla de acceso.',
  'Ex.: Ana': 'Ej.: Ana',
  'Salvar e-mail': 'Guardar correo',
  'Ativa agora': 'Activa ahora',
  'Ativa {time}': 'Activa {time}',
  'Encerrar sessão: {label}': 'Cerrar sesión: {label}',
  'Encerrando…': 'Cerrando…',
  Encerrar: 'Cerrar',
  'Digite o e-mail da conta ({email})': 'Escribe el correo de la cuenta ({email})',
  'Excluindo…': 'Eliminando…',
  'Informe o novo e-mail.': 'Escribe el nuevo correo.',
  'Esse já é o seu e-mail.': 'Ese ya es tu correo.',
  'Confirme com a sua senha.': 'Confirma con tu contraseña.',
  'E-mail alterado. Use o novo e-mail na próxima vez que entrar.':
    'Correo cambiado. Usa el nuevo la próxima vez que entres.',
  'Informe a senha atual.': 'Escribe la contraseña actual.',
  'Escolha a nova senha.': 'Elige la nueva contraseña.',
  'Repita a nova senha.': 'Repite la nueva contraseña.',
  'Senha criada. Agora você também entra com e-mail e senha.':
    'Contraseña creada. Ahora también puedes entrar con correo y contraseña.',
  'Senha alterada. As outras sessões foram encerradas.':
    'Contraseña cambiada. Se cerraron las demás sesiones.',
  'Sessão encerrada: {device}.': 'Sesión cerrada: {device}.',
  'Você saiu de todos os outros lugares.': 'Se cerró tu sesión en todos los demás lugares.',
  'Digite o e-mail da conta.': 'Escribe el correo de la cuenta.',
  'Esse não é o e-mail da sua conta.': 'Ese no es el correo de tu cuenta.',
  'Sua conta foi excluída.': 'Tu cuenta se eliminó.',

  // settings/components/menu-settings
  Comportamento: 'Comportamiento',
  'No celular o menu vira a barra do rodapé e não recolhe.':
    'En el teléfono, el menú pasa a ser la barra inferior y no se contrae.',
  'Estado do menu': 'Estado del menú',
  'Recolhido mostra só os ícones. Também dá pra trocar com a tecla [.':
    'Contraído muestra solo los iconos. También puedes cambiarlo con la tecla [.',
  Recolhido: 'Contraído',
  'Mostrar dica do atalho': 'Mostrar la pista del atajo',
  '"Atalho M" embaixo do botão de recolher o menu.':
    '"Atajo M" debajo del botón de contraer el menú.',
  'Itens do menu': 'Elementos del menú',
  'Arraste pela alça ou use as setas pra mudar a ordem. Desligue o que não usa.':
    'Arrastra desde el asa o usa las flechas para cambiar el orden. Desactiva lo que no uses.',
  Fixo: 'Fijo',
  'Sempre aparece, pra você conseguir voltar aqui': 'Siempre aparece, para que puedas volver aquí',
  'Atalhos de projetos': 'Accesos directos a proyectos',
  'Grupos de projetos embaixo das páginas, pra abrir um quadro com um clique.':
    'Grupos de proyectos debajo de las páginas, para abrir un tablero con un clic.',
  'Projetos marcados com estrela.': 'Proyectos marcados con una estrella.',
  'Os últimos projetos criados.': 'Los últimos proyectos creados.',
  'Projetos por grupo': 'Proyectos por grupo',
  'Quantos aparecem em cada grupo.': 'Cuántos aparecen en cada grupo.',
  'O menu da prévia já segue a ordem, os itens e os atalhos que você escolher.':
    'El menú de la vista previa ya sigue el orden, los elementos y los accesos directos que elijas.',
  'Subir {label}': 'Subir {label}',
  'Descer {label}': 'Bajar {label}',
  'Sempre visível': 'Siempre visible',
  'Mostrar {label}': 'Mostrar {label}',

  // settings/components/notification-settings
  'Notificações no app': 'Notificaciones en la aplicación',
  'Aparecem no sino do topo quando outra pessoa mexe num quadro que você participa.':
    'Aparecen en la campana de arriba cuando otra persona hace cambios en un tablero en el que participas.',
  'Desligado, o sino fica sem contador.': 'Si están desactivadas, la campana no muestra contador.',
  'O que te avisar': 'Qué notificarte',
  '{$INTERPOLATION} de {$INTERPOLATION_1} tipos ligados.':
    '{$INTERPOLATION} de {$INTERPOLATION_1} tipos activados.',
  'Ligar todos': 'Activar todos',
  'Desligar todos': 'Desactivar todos',
  'Tarefas criadas': 'Tareas creadas',
  'Alguém criou uma tarefa num quadro seu.': 'Alguien creó una tarea en un tablero tuyo.',
  'Tarefas movidas': 'Tareas movidas',
  'Uma tarefa mudou de coluna, como de "A Fazer" pra "Em Andamento".':
    'Una tarea cambió de columna, por ejemplo de "Por hacer" a "En curso".',
  Edições: 'Ediciones',
  'Mudaram o texto, as etiquetas ou a checklist.':
    'Alguien cambió el texto, las etiquetas o la checklist.',
  'A prioridade de uma tarefa mudou.': 'Cambió la prioridad de una tarea.',
  Anexos: 'Archivos adjuntos',
  'Anexaram um arquivo.': 'Alguien adjuntó un archivo.',
  'Uma tarefa foi passada para alguém.': 'Se asignó una tarea a alguien.',
  'Alguém comentou numa tarefa.': 'Alguien comentó en una tarea.',
  'Tarefas excluídas': 'Tareas eliminadas',
  'Alguém excluiu uma tarefa.': 'Alguien eliminó una tarea.',

  // settings/components/shortcut-settings
  'Cada letra é a inicial do que ela faz: B de Buscar, N de Nova, M de Menu. Os atalhos de uma letra só não funcionam enquanto você digita num campo ou com uma janela aberta.':
    'Cada letra es la inicial de lo que hace: B de Buscar, N de Nueva, M de Menú. Los atajos de una sola letra no funcionan mientras escribes en un campo o tienes una ventana abierta.',
  Geral: 'General',
  'Buscar tarefas e projetos': 'Buscar tareas y proyectos',
  'Nova tarefa (em Meus Projetos, novo projeto; no Marketplace, novo template)':
    'Nueva tarea (en Mis proyectos, nuevo proyecto; en el Marketplace, nueva plantilla)',
  'Abrir ou recolher o menu lateral': 'Abrir o contraer el menú lateral',
  'Fechar janela ou painel aberto': 'Cerrar la ventana o el panel abierto',
  'Ir para': 'Ir a',
  'Marketplace de templates': 'Marketplace de plantillas',
  'Esta lista de atalhos': 'Esta lista de atajos',
  'Salvar ou criar a tarefa': 'Guardar o crear la tarea',
  'Sair do título sem quebrar linha': 'Salir del título sin saltar de línea',
  Busca: 'Búsqueda',
  'Andar pelos resultados': 'Moverse por los resultados',
  'Abrir o resultado escolhido': 'Abrir el resultado elegido',

  // statistics/components/chart-card
  'Ver gráfico': 'Ver gráfico',
  'Ver tabela': 'Ver tabla',
  'Ainda não há dados nesse período': 'Todavía no hay datos en este período',

  // statistics/components/column-chart
  'Ainda em andamento': 'Todavía en curso',
  '{label}. Use as setas para percorrer os períodos.':
    '{label}. Usa las flechas para recorrer los períodos.',

  // statistics/components/flow-chart
  '{label}. Use as setas para percorrer os dias.':
    '{label}. Usa las flechas para recorrer los días.',
  'Hoje, {date}': 'Hoy, {date}',
};
