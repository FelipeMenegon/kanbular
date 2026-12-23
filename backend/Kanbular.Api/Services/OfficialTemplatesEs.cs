using static Kanbular.Api.Services.OfficialTemplates;

namespace Kanbular.Api.Services;

// Os templates do Kanbular em espanhol. Mesmas chaves, colunas e tarefas do português
// (OfficialTemplates.cs): mudou lá, mude aqui e no inglês. O que só existe no Brasil
// (ENEM, Serasa, ABNT) vira o equivalente que serve em qualquer país.
public static class OfficialTemplatesEs
{
    public static readonly IReadOnlyList<OfficialTemplate> All =
    [
        new("start-here", new(
            "Conoce Kanbular",
            "Aprende a usar el tablero con la práctica: mueve, edita y crea tareas hasta que todo llegue a Hecho",
            "other", "purple", "gradient", AllowNewTasks: true,
            [
                new(null, "Empieza aquí",
                [
                    High("Arrastra esta tarea a Hecho",
                        """
                        Cada tarjeta es una tarea y cada columna es una etapa. Cuando algo avanza, arrastras la tarjeta a la columna siguiente.

                        En el teléfono, mantén el dedo sobre la tarjeta un instante antes de arrastrar.
                        """),
                    High("Abre una tarea y cambia algo",
                        """
                        Haz clic en la tarjeta para ver los detalles. El título, la descripción, la prioridad y el estado se cambian allí mismo.

                        Después haz clic en Guardar o pulsa Ctrl S.
                        """),
                    High("Crea tu primera tarea",
                        """
                        Usa el botón Nueva tarea, arriba, o pulsa la tecla N. La tarea entra en la primera columna del tablero.

                        Consejo: empieza el título con un verbo. "Llamar al dentista" ayuda más que "Dentista".
                        """),
                ]),
                new(null, "Hazlo a tu manera",
                [
                    Medium("Cambia el nombre de una columna",
                        "Haz clic en su nombre, escribe el nuevo y pulsa Enter. En el proyecto Principal las columnas son fijas; en todos los demás puedes cambiarlas."),
                    Medium("Añade una columna",
                        "El botón Añadir columna está en la parte superior del tablero. Una columna En espera, por ejemplo, separa lo que depende de otra persona."),
                    Medium("Ordena las tareas de una columna",
                        "Haz clic en los tres puntos de la columna. En ese mismo menú se elimina una columna que no uses."),
                    Low("Elige el tema y el color de la aplicación",
                        "Está en Configuración, en la parte de Apariencia."),
                ]),
                new(null, "Ve más allá",
                [
                    Medium("Adjunta un archivo a una tarea",
                        "Abre la tarea y haz clic en Adjuntar archivo. Si es una imagen, puedes pegarla con Ctrl V directamente en la descripción."),
                    Medium("Invita a alguien al tablero",
                        """
                        1. En el menú lateral, añade a la persona como colaboradora con su código.
                        2. En Mis proyectos, haz clic en el icono de añadir persona de la tarjeta del proyecto.
                        3. La persona recibe la invitación en la campana y entra cuando acepta.
                        """),
                    Low("Usa el teclado",
                        "B abre la búsqueda, N crea una tarea y P lleva a Mis proyectos. Pulsa A para ver todos los atajos."),
                    Low("Usa otra plantilla del Marketplace",
                        "Usar una plantilla crea una copia solo tuya en Mis proyectos. Puedes cambiarlo todo en ella: la original sigue igual."),
                ]),
                Done("Hecho"),
            ])),

        new("change-your-life", new(
            "Empieza a cambiar de vida",
            "Un hábito pequeño a la vez, repetido hasta que sea fácil. Sin intentar cambiarlo todo de golpe",
            "personal", "teal", "gradient", AllowNewTasks: true,
            [
                new(null, "Primer paso",
                [
                    Low("Cómo usar este tablero",
                        """
                        Haz las tareas de esta columna una vez, para elegir por dónde empezar.

                        Después, pasa un hábito de Ideas de hábitos a Practicando. Cuando te salga sin esfuerzo, muévelo a Ya es un hábito y pasa el siguiente.
                        """),
                    High("Escribir qué quiero cambiar",
                        "Basta con una frase. Ejemplo: quiero tener más energía por la mañana. Anótalo aquí, en la descripción, para releerlo en los días difíciles."),
                    High("Elegir un solo hábito",
                        "El más pequeño posible. Dos minutos al día ya cuentan, porque al principio lo que importa es repetir."),
                    Medium("Unir el hábito a algo que ya hago",
                        "Ejemplo: después de cepillarme los dientes, me estiro durante dos minutos. La rutina antigua se convierte en el recordatorio de la nueva."),
                    Low("Contárselo a alguien de confianza",
                        "Saber que alguien te va a preguntar ayuda a no abandonar en la primera semana."),
                ]),
                new(null, "Ideas de hábitos",
                [
                    Medium("Beber un vaso de agua al despertar", "Deja el vaso listo la noche anterior."),
                    Medium("Caminar 10 minutos", "Cuenta ir a pie a hacer la compra."),
                    Medium("Dormir y despertar a la misma hora", "Empieza por la hora de despertarte: es más fácil de controlar."),
                    Low("Leer 5 páginas", "Deja el libro donde suele estar el teléfono."),
                    Low("Anotar algo bueno del día", ""),
                    Low("Guardar el teléfono media hora antes de dormir", "Cargarlo lejos de la cama ya resuelve buena parte."),
                ]),
                new(null, "Practicando",
                [
                    Medium("Revisión del domingo",
                        """
                        Responde aquí, todas las semanas:
                        - ¿Cuántos días lo hice?
                        - ¿Qué me lo impidió?
                        - ¿Necesito hacer el hábito más pequeño?

                        ¿Fallaste un día? Solo evita fallar dos seguidos.
                        """),
                ]),
                new(null, "Ya es un hábito", []),
            ])),

        new("get-out-of-debt", new(
            "Sal de las deudas",
            "Descubre cuánto debes, negocia con calma y paga una deuda a la vez",
            "finance", "red", "solid", AllowNewTasks: true,
            [
                new(null, "Averiguar",
                [
                    Low("Cómo usar este tablero",
                        """
                        Haz las tareas de esta columna para ver el tamaño del problema.

                        Después, crea una tarea para cada deuda, con el importe y los intereses en la descripción. Avanza por el tablero: Negociar, Pagando y, al final, Pagada.
                        """),
                    High("Hacer una lista de todas las deudas",
                        """
                        Para cada una, anota:
                        - A quién le debes
                        - Cuánto falta por pagar
                        - Los intereses por mes
                        - Si ya está atrasada

                        Incluye tarjetas, descubiertos bancarios, compras a plazos y lo que le debes a la familia.
                        """),
                    High("Consultar mi historial de crédito",
                        "Muestra los préstamos y las deudas atrasadas a tu nombre. En muchos países es gratis: busca la fuente oficial y desconfía de quien cobre por la consulta."),
                    High("Calcular cuánto sobra al mes",
                        "Lo que entra, menos vivienda, comida, transporte y facturas básicas. Lo que sobra es lo máximo que puedes dedicar a las cuotas."),
                    Medium("Recortar un gasto de este mes",
                        "Mira el extracto de la tarjeta y busca suscripciones que no usas. Un recorte que dura vale más que diez que no puedes mantener."),
                ]),
                new(null, "Negociar",
                [
                    High("Decidir por cuál empezar",
                        """
                        Primero, lo que pueda cortar un servicio esencial o quitarte un bien: alquiler, luz, agua, hipoteca o préstamo del auto.

                        Después, la de intereses más altos. Casi siempre es la tarjeta o el descubierto bancario.
                        """),
                    High("Pedir una propuesta al acreedor",
                        "Contáctalo tú, por el canal oficial. Di cuánto puedes pagar y pregunta el precio al contado y a plazos. No hace falta aceptar en el momento."),
                    Medium("Comparar el total, y no solo la cuota",
                        "Una cuota pequeña durante mucho tiempo puede costar bastante más. Multiplica la cuota por el número de meses antes de cerrar el acuerdo."),
                    Medium("Comprobar a quién le voy a pagar",
                        "Antes de pagar, comprueba que el nombre de quien recibe es de verdad el del acreedor. Las estafas con acuerdos falsos son comunes."),
                    Low("Buscar ayuda si las cuentas no cuadran",
                        "Si pagarlo todo significa quedarte sin lo básico, busca la oficina de defensa del consumidor de tu ciudad o una entidad que asesore sobre deudas. Muchas orientan gratis."),
                ]),
                new(null, "Pagando",
                [
                    Medium("Pagar las cuotas del mes",
                        "Fija el vencimiento para justo después del día en que cobras. Así el dinero sale antes de convertirse en otra cosa."),
                    Medium("No crear una deuda nueva",
                        "Mientras pagas las antiguas, usa la tarjeta de débito o efectivo. Dejar la de crédito en casa ayuda."),
                ]),
                new(null, "Pagada",
                [
                    Low("Guardar los comprobantes",
                        "Cuando pagues una deuda, adjunta el comprobante a su tarea y muévela aquí. Unas semanas después, comprueba que ya no aparece como pendiente en tu historial de crédito."),
                ]),
            ])),

        new("plan-the-week", new(
            "Planificación de la semana",
            "Sácalo todo de la cabeza, elige lo que importa y ten claro qué hacer cada día",
            "personal", "blue", "gradient", AllowNewTasks: true,
            [
                new(null, "Bandeja de entrada",
                [
                    Low("Cómo usar este tablero",
                        """
                        Todo lo que surja entra aquí primero, sin pensarlo mucho.

                        Una vez por semana, pasa a Esta semana solo lo que quepa en ella. Por la mañana, pasa hasta tres tareas a Hoy.
                        """),
                    High("Vaciar la cabeza",
                        "Crea una tarea para cada cosa, grande o pequeña. Con diez minutos basta."),
                    Medium("Revisar la agenda de los próximos 7 días",
                        "Los compromisos con hora fija también ocupan la semana. Cuenta con ellos antes de elegir el resto."),
                ]),
                new(null, "Esta semana",
                [
                    High("Elegir las 3 prioridades de la semana",
                        "Pregúntate: si solo tres cosas salieran bien, ¿cuáles serían? Márcalas con prioridad alta."),
                    Medium("Reservar tiempo para descansar",
                        "Ponlo en el tablero como cualquier otra tarea. Lo que no tiene lugar en la semana no sucede."),
                ]),
                new(null, "Hoy",
                [
                    Medium("Hacer primero la más importante",
                        "Antes de abrir los mensajes, si es posible."),
                ]),
                new(null, "Esperando a alguien",
                [
                    Low("Anotar de quién depende y cuándo insistir",
                        "Mueve aquí lo que está parado por otra persona. En la descripción, escribe su nombre y el día en que volverás a preguntar."),
                ]),
                Done("Hecho"),
            ])),

        new("monthly-bills", new(
            "Facturas del mes",
            "Mira de un vistazo lo que falta pagar, lo que está programado y lo que ya está pagado",
            "finance", "green", "solid", AllowNewTasks: true,
            [
                new(null, "Por pagar",
                [
                    Low("Cómo usar este tablero",
                        """
                        Borra lo que no tengas y escribe el vencimiento en el título de cada factura. Ejemplo: Internet, día 10.

                        Mueve a Programada lo que ya dejaste listo en el banco y a Pagada lo que salió de la cuenta. Cuando empiece otro mes, arrástralo todo de vuelta aquí.
                        """),
                    High("Alquiler o hipoteca", ""),
                    High("Electricidad", ""),
                    High("Agua", ""),
                    High("Tarjeta de crédito",
                        "Paga el total siempre que puedas. Lo que queda para el mes siguiente genera los intereses más altos del banco."),
                    Medium("Internet", ""),
                    Medium("Teléfono", ""),
                    Medium("Gastos de comunidad", ""),
                    Low("Suscripciones", "Anótalas todas aquí, en la descripción. Verlas juntas ayuda a decidir cuál cancelar."),
                ]),
                new(null, "Programada",
                [
                    Low("Domiciliar los pagos fijos",
                        "Las facturas con un importe parecido todos los meses son buenas candidatas para el pago automático. Sigue revisando lo que te cobran."),
                ]),
                new(null, "Pagada",
                [
                    Low("Adjuntar los comprobantes",
                        "Abre la tarea de la factura y adjunta el archivo. Será fácil encontrarlo si alguien te la cobra otra vez."),
                ]),
            ])),

        new("enem", new(
            "Aprobar el examen de ingreso",
            "Estudia por materia, repasa antes de olvidar y escribe un ensayo por semana",
            "studies", "blue", "solid", AllowNewTasks: true,
            [
                new(null, "Por estudiar",
                [
                    Low("Cómo usar este tablero",
                        """
                        Cada tarea es un tema. Estudia uno, haz ejercicios y muévelo a Repasar. ¿Te fue bien en el repaso? Pasa a Dominado.

                        La lista es un comienzo con temas que suelen aparecer. Cámbialos por los de tu examen y crea tareas para tus puntos débiles.
                        """),
                    High("Matemáticas: porcentajes, razones y proporciones", "Son la base de buena parte del examen, también en ciencias."),
                    High("Matemáticas: lectura de gráficos y tablas", ""),
                    High("Lengua: comprensión de lectura", "Practica leyendo la pregunta antes que el texto."),
                    Medium("Matemáticas: funciones lineales y cuadráticas", ""),
                    Medium("Matemáticas: geometría plana y del espacio", ""),
                    Medium("Biología: ecología", ""),
                    Medium("Química: estequiometría", ""),
                    Medium("Física: energía y electricidad", ""),
                    Medium("Historia: el siglo XX en tu país", ""),
                    Medium("Geografía: urbanización y medio ambiente", ""),
                    Low("Filosofía y sociología: ciudadanía y trabajo", ""),
                ]),
                new(null, "Estudiando",
                [
                    High("Ensayo de la semana",
                        """
                        Escribe un texto argumentativo con la extensión y el tiempo que da tu examen.

                        Busca los criterios de corrección y úsalos como lista de control. Pide a alguien que lo corrija y reescribe las partes débiles.
                        """),
                    High("Resolver un examen anterior",
                        "Busca exámenes anteriores y sus respuestas en el sitio oficial. Hazlo con reloj, como el día del examen, y anota los temas en los que fallaste."),
                ]),
                new(null, "Repasar",
                [
                    Medium("Rehacer las preguntas que fallé",
                        "Sin mirar la respuesta. Si vuelves a fallar, el tema regresa a Por estudiar."),
                ]),
                new(null, "Dominado", []),
            ])),

        new("final-paper", new(
            "Tesis sin desesperación",
            "Del tema a la defensa, con las etapas en orden y un lugar para lo que tiene tu tutor",
            "studies", "purple", "dashed", AllowNewTasks: false,
            [
                new("todo", "Por hacer",
                [
                    Low("Cómo usar este tablero",
                        """
                        Las tareas están en el orden en que suelen suceder. Pasa una o dos a la vez a En curso.

                        ¿Le enviaste algo a tu tutor? Muévelo a Con el tutor y sigue con otra parte mientras esperas.
                        """),
                    High("Leer las normas de tesis de la facultad",
                        "Los plazos, el formato y el número de páginas cambian de una carrera a otra. Adjunta las normas a esta tarea."),
                    High("Elegir el tema y escribir la pregunta",
                        "Un buen tema cabe en una pregunta que puedes responder a tiempo. Si caben tres, es demasiado grande."),
                    High("Acordar las fechas con el tutor",
                        "Define cada cuánto hablarán y cuándo necesita recibir cada parte."),
                    Medium("Buscar las referencias",
                        "Google Académico, SciELO y el repositorio de tu facultad son buenos comienzos. Guarda el enlace y la cita de todo lo que leas."),
                    Medium("Definir la metodología", "Cómo vas a responder a la pregunta: entrevistas, datos, revisión de textos, experimento."),
                    Medium("Escribir el marco teórico", ""),
                    Medium("Recopilar y analizar los datos", ""),
                    Medium("Escribir los resultados", ""),
                    Medium("Escribir la conclusión y, por último, la introducción",
                        "Es más fácil presentar el trabajo cuando ya sabes cómo termina."),
                    Medium("Revisar las normas de estilo", "Citas, referencias, márgenes y numeración, según el estilo que pida tu facultad. Reserva un día solo para esto."),
                    Medium("Preparar las diapositivas y ensayar en voz alta", "Con cronómetro, dentro del tiempo que da el tribunal."),
                ]),
                new("in-progress", "En curso", []),
                new(null, "Con el tutor", []),
                Done("Hecho"),
            ])),

        new("job-search", new(
            "Búsqueda de empleo",
            "Sigue cada postulación, del currículum a la oferta, sin perder ninguna respuesta",
            "work", "green", "gradient", AllowNewTasks: true,
            [
                new(null, "Preparar",
                [
                    Low("Cómo usar este tablero",
                        """
                        Haz las tareas de esta columna antes de empezar a enviar currículums.

                        Después, crea una tarea para cada vacante, con el enlace y la fecha en la descripción. Muévela a medida que avance.
                        """),
                    High("Actualizar el currículum",
                        "Una o dos páginas. En cada experiencia, cuenta qué mejoró gracias a ti, y no solo lo que hacías."),
                    High("Actualizar LinkedIn", "Título, resumen y las mismas fechas del currículum."),
                    Medium("Avisar a conocidos de que estoy buscando",
                        "Di qué tipo de puesto quieres. Muchas recomendaciones nacen de una conversación sencilla."),
                ]),
                new(null, "Quiero postularme",
                [
                    Medium("Elegir 5 vacantes que encajen conmigo",
                        "Una tarea por vacante. Ajusta el currículum a cada una, con las palabras del anuncio que sean verdad en tu caso."),
                ]),
                new(null, "Currículum enviado",
                [
                    Low("Preguntar por las que no respondieron",
                        "Después de una o dos semanas, un mensaje corto y amable es bienvenido."),
                ]),
                new(null, "Entrevista",
                [
                    High("Preparar la entrevista",
                        """
                        - Vuelve a leer el sitio de la empresa y la descripción del puesto
                        - Ten listas dos historias tuyas: un problema resuelto y un error que te enseñó algo
                        - Lleva tres preguntas para hacer
                        """),
                ]),
                new(null, "Oferta",
                [
                    Medium("Comparar más allá del salario",
                        "Beneficios, tipo de contrato, horario, desplazamiento y posibilidad de crecer. Pide la oferta por escrito."),
                ]),
                new(null, "Esta vez no", []),
            ])),

        new("content-calendar", new(
            "Calendario de contenido",
            "De la idea a la publicación: mira lo que falta grabar, editar y publicar",
            "creative", "pink", "gradient", AllowNewTasks: true,
            [
                new(null, "Ideas",
                [
                    Low("Cómo usar este tablero",
                        """
                        Cada tarea es un contenido. Nace aquí y avanza hasta Publicado.

                        Cambia estas sugerencias por las tuyas y escribe la fecha de publicación en el título. Ejemplo: 12 de marzo, preguntas de los seguidores.
                        """),
                    Medium("Responder a una pregunta que siempre me hacen", "Mira los comentarios y los mensajes. La duda de una persona suele ser la de muchas."),
                    Medium("Enseñar algo en 3 pasos", ""),
                    Medium("Mostrar lo que hay detrás de cámaras", "Cómo trabajas, con desorden y todo."),
                    Low("Contar un error y lo que aprendí", ""),
                    Low("Rehacer un contenido antiguo que funcionó bien", "Otro formato, la misma idea. Quien llegó después todavía no lo ha visto."),
                ]),
                new(null, "Guion",
                [
                    High("Escribir la primera frase",
                        "Decide si la persona se queda. Di enseguida qué va a ganar."),
                    Medium("Elegir una sola petición para el final", "Comentar, guardar o visitar el enlace. Pedirlo todo a la vez le quita fuerza."),
                ]),
                new(null, "Grabando",
                [
                    Medium("Grabar varios el mismo día", "Así montas la luz, el sonido y el escenario una sola vez."),
                ]),
                new(null, "Editando",
                [
                    Medium("Poner subtítulos", "Mucha gente mira sin sonido, y quien no oye también necesita entender."),
                ]),
                new(null, "Publicado",
                [
                    Low("Anotar el resultado después de una semana",
                        "Escribe los números en la descripción de cada contenido. A fin de mes, mira qué tienen en común los mejores."),
                ]),
            ])),

        new("meal-prep", new(
            "Comidas para la semana",
            "Menú, compras y preparación en un solo día, para comer bien sin cocinar todas las noches",
            "health", "orange", "solid", AllowNewTasks: true,
            [
                new(null, "Menú",
                [
                    Low("Cómo usar este tablero",
                        """
                        Sigue las columnas de izquierda a derecha: elige los platos, compra y cocina.

                        La semana siguiente, arrastra las tareas de vuelta y cambia solo los platos.
                        """),
                    High("Contar cuántas comidas necesito", "Ejemplo: el almuerzo de lunes a viernes son 5 recipientes."),
                    High("Elegir 2 o 3 platos",
                        "Arma cada uno con un cereal, una proteína y verduras. Más de tres platos la primera vez cansa."),
                    Low("Ver qué hay ya en casa", "Empieza el menú por lo que está a punto de vencer."),
                ]),
                new(null, "Compras",
                [
                    High("Granos y pastas", "Arroz, frijoles, lentejas, pasta."),
                    High("Proteínas", "Pollo, carne, huevos, garbanzos, tofu."),
                    High("Verduras y hortalizas", "Las hojas crudas no se congelan bien: deja la ensalada para el mismo día."),
                    Medium("Recipientes con tapa aptos para el congelador", ""),
                ]),
                new(null, "Día de preparación",
                [
                    High("Cocinar primero lo que más tarda", "Los frijoles y los asados van primero, y las verduras mientras tanto."),
                    High("Separar en porciones", "En cuanto deje de salir vapor, tapa los recipientes y llévalos al refrigerador. No los dejes enfriar durante horas en la cocina."),
                    Medium("Etiquetar con el plato y la fecha", ""),
                    Medium("Refrigerador para ahora, congelador para después",
                        "Deja en el refrigerador solo lo que vayas a comer en un máximo de 3 días. Congela el resto. Para descongelar, pásalo al refrigerador la noche anterior."),
                ]),
                Done("Listo"),
            ])),

        new("moving-house", new(
            "Mudanza de casa",
            "Contrato, cajas, transporte y cambio de dirección, cada cosa a su tiempo",
            "home", "orange", "gradient", AllowNewTasks: true,
            [
                new(null, "Un mes antes",
                [
                    Low("Cómo usar este tablero",
                        "Las columnas son los plazos. Mueve cada tarea a Hecho cuando la termines y, si más personas se mudan contigo, invítalas para repartir el trabajo."),
                    High("Leer el contrato con calma", "Plazo, actualización del precio, penalización y quién paga qué. Adjunta una copia aquí."),
                    High("Avisar de que me voy", "Si alquilas, tienes que avisar con antelación. El plazo está en tu contrato actual."),
                    High("Pedir tres presupuestos de mudanza", "Pregunta si incluyen montaje, embalaje y seguro. Confírmalo por escrito."),
                    Medium("Donar o vender lo que no me llevo", "Cada cosa menos es una caja menos."),
                    Medium("Juntar cajas, cinta y periódicos", "Los supermercados y las farmacias suelen regalar las cajas."),
                ]),
                new(null, "Una semana antes",
                [
                    High("Pedir luz, agua, gas e internet en la casa nueva", "Internet puede tardar días en instalarse. Pídelo primero."),
                    High("Embalar por habitación", "Escribe en la caja la habitación y lo que hay dentro. Los libros van en cajas pequeñas."),
                    Medium("Cambiar la dirección", "Banco, trabajo, escuela, tiendas y seguro médico."),
                    Medium("Preparar la maleta de los primeros días", "Ropa, medicamentos, cargador, documentos y papel higiénico."),
                ]),
                new(null, "El día de la mudanza",
                [
                    High("Fotografiar la casa antigua vacía", "Ayuda si hay dudas en la inspección de salida."),
                    High("Llevar conmigo los documentos y objetos de valor", ""),
                    Medium("Revisar las cajas al llegar", "Numéralas antes y táchalas una por una."),
                ]),
                new(null, "Casa nueva",
                [
                    High("Anotar los desperfectos en la inspección de entrada", "Con foto y fecha, y envíaselo a la inmobiliaria o al dueño."),
                    Medium("Cambiar la cerradura", "No sabes quién tiene copia de la llave. Si alquilas, acuérdalo antes con el dueño."),
                    Medium("Montar primero las camas y el baño", "El resto puede esperar hasta mañana."),
                ]),
                Done("Hecho"),
            ])),

        new("dream-trip", new(
            "El viaje de mis sueños",
            "Destino, documentos, reservas y maleta, todo resuelto antes de salir",
            "other", "teal", "dashed", AllowNewTasks: true,
            [
                new(null, "Planificar",
                [
                    Low("Cómo usar este tablero",
                        """
                        Resuelve una columna a la vez: Planificar, Reservar y Antes de salir.

                        Adjunta pasajes y reservas a las tareas, para encontrarlo todo en un solo lugar. ¿Vas con alguien? Invítalo al tablero.
                        """),
                    High("Definir cuánto puedo gastar", "Transporte, alojamiento, comida, paseos y un margen para imprevistos."),
                    High("Elegir el destino y la época", "Mira el clima y los días festivos de allí. Fuera de la temporada alta suele salir más barato."),
                    High("Revisar los documentos necesarios",
                        "Si viajas a otro país, mira si necesitas visa o vacunas. Muchos países piden un pasaporte con al menos 6 meses de vigencia."),
                ]),
                new(null, "Reservar",
                [
                    High("Pasajes", "Compara con uno o dos días de diferencia. Revisa si el equipaje facturado está incluido en el precio."),
                    High("Alojamiento", "Mira la ubicación en el mapa y las reglas de cancelación antes que el precio."),
                    Medium("Seguro de viaje", "Algunos países lo exigen. Aunque no lo exijan, la atención médica en el extranjero puede salir cara."),
                    Low("Paseos que se agotan", "Solo los que necesitan hora reservada. Deja el resto libre."),
                ]),
                new(null, "Antes de salir",
                [
                    High("Preparar los documentos y una copia digital", ""),
                    Medium("Avisar al banco o activar la tarjeta para usarla fuera", ""),
                    Medium("Descargar mapas para usar sin internet", ""),
                    Medium("Hacer la maleta", "Los medicamentos de uso continuo van en el equipaje de mano, con la receta."),
                    Low("Acordar quién cuida la casa, las plantas y las mascotas", ""),
                ]),
                new(null, "Durante el viaje",
                [
                    Low("Lugares para conocer", "Crea una tarea para cada uno y muévela a Hecho después de la visita."),
                ]),
                Done("Hecho"),
            ])),
    ];
}
