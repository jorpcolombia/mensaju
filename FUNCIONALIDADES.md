# Funcionalidades de Mensaju

Listado interno de todo lo que la aplicación hace hoy, por área. Se actualiza en el mismo commit que agrega, cambia o quita una funcionalidad (regla en [CLAUDE.md](CLAUDE.md)). Lo que falta y su prioridad están en [ROADMAP.md](ROADMAP.md); el detalle técnico, en el [README](README.md) y en los `CLAUDE.md` de cada workspace.

Última actualización: 16 de diciembre de 2026.

## Plataformas

- **Web** en producción, instalable en el teléfono (por separado para clientes y para el equipo).
- **Android e iOS**: solo esqueletos de código, sin compilar.
- Idiomas: español, inglés y portugués en la web, los correos, los SMS y las notificaciones.

## Organizaciones, cuentas y equipo

- Organizaciones con varias cuentas (perfiles que ven los clientes: nombre, foto, descripción, país, zona horaria, sitios web e idioma).
- Cuentas personales de un solo usuario, con la foto de su perfil de Clerk.
- Miembros y administradores de la organización, invitaciones por correo verificado y permisos por cuenta (`messages:read`, `messages:send`).
- Enlace público de cada cuenta, `/m/<nombre>`, con `?text=` para dejar un mensaje escrito.
- Packs de stickers propios de cada organización.
- Verificación de organizaciones y cuentas personales: se pide desde el panel y la decide un administrador de la plataforma. Sin verificar, el límite es de 20 mensajes por hora.
- Planes Free, Premium y Enterprise, con límites de mensajes por día, contactos por mes, cuentas por organización y miembros por lista de difusión. Cada organización ve su uso en la sección Plan.

## Clientes

- Se identifican por teléfono, correo o documento; un solo perfil, sin importar por cuál se llegue.
- Entrada con Clerk (Google o código por correo) más un teléfono verificado; con código por SMS (Onurix) o WhatsApp (Atria); o escribiendo un código al WhatsApp de Mensaju.
- Directorio de cuentas verificadas en su bandeja.
- Aviso por correo o SMS cuando un equipo les escribe y nunca han entrado.
- Solicitudes de mensaje: lo que una cuenta escribe primero llega aparte, y la cuenta puede enviar 3 mensajes hasta que la persona acepte.
- Bloquear y reportar una cuenta.
- Descargar o borrar todos sus datos desde `/account`.
- Ocultar sus confirmaciones de lectura y su última vez.
- Una persona del equipo también puede ser cliente de otras cuentas, en la misma bandeja.

## Conversaciones y mensajes

- Una conversación por cuenta y cliente, en tiempo real (Ably). Cualquiera de los dos lados puede empezarla.
- Envío inmediato con reintento si no hay conexión, sin duplicados (`clientId`).
- Adjuntos: fotos, videos, audios, notas de voz y documentos, varios por mensaje. Las fotos se achican y pierden su ubicación.
- Stickers: el pack de Mensaju, los de la organización y los favoritos de cada persona.
- Responder citando, emojis por nombre y reacciones (una por lado).
- Editar (15 minutos), borrar para todos (48 horas) y reenviar.
- Estados enviado, entregado y leído; en línea, escribiendo, grabando y última vez.
- Vista previa de enlaces, ubicación en mapa y tarjeta de contacto.
- Encuestas (ambos lados); botones (hasta 3) y listas (hasta 10 opciones) del equipo.
- Mensajes temporales (24 horas, 7 días o 90 días) y fotos o videos para ver una vez.
- Mensajes destacados, galería de la conversación (fotos, videos, documentos y enlaces) y marcar como no leído.
- Fijar, silenciar y archivar conversaciones (de cada persona), buscar dentro de una conversación y buscar en la bandeja por nombre, texto o teléfono (7 dígitos o más).
- Nombre propio del cliente para el equipo, que el cliente nunca ve.
- Notificaciones web push, sonido y contador de no leídos en la pestaña y el ícono.

## Herramientas del equipo

- Respuestas rápidas con `/` en el campo de texto, con `{nombre}`.
- Etiquetas de colores en las conversaciones, para filtrar la bandeja.
- Mensajes de bienvenida y de ausencia, con horario de atención por día; no cuentan para el plan.
- Mensajes programados, de un minuto a 90 días.
- Notas internas entre los mensajes, que solo ve el equipo, con menciones que notifican.
- Listas de difusión: el mismo mensaje a varias conversaciones, cada uno en su propio chat.

## Integraciones

- API REST con tokens `snd_…` por cuenta, con permisos, vencimiento y revocación. Documentación pública en `/docs`.
- Servidor MCP en `/api/mcp` para asistentes de IA. Herramientas: `get_account`, `list_conversations`, `get_messages`, `search_messages`, `mark_as_read`, `reply`, `start_conversation`, `edit_message`, `send_poll`, `list_labels`, `set_conversation_labels`, `list_quick_replies`, `schedule_message`, `list_scheduled_messages`, `cancel_scheduled_message`, `list_notes`, `add_note` y las de listas de difusión.
- Webhooks por cuenta (hasta 5), firmados y con reintentos. Eventos: `message.created`, `message.updated`, `conversation.read`, `conversation.accepted`, `conversation.blocked`, `conversation.unblocked`, `conversation.labeled`, `poll.voted`, `conversation.disappearing`, `note.created`.

## Panel de administración (`/admin`)

- Revisar y decidir solicitudes de verificación, suspender y restablecer.
- Asignar planes, con límites propios para Enterprise.
- Retirar stickers que incumplen las reglas.
- Revisar las cuentas reportadas.
- Registro de auditoría de verificaciones y planes.

## Sitio público

- Inicio (`/`), planes con formulario de contacto (`/pricing`), términos (`/terms`), política de datos (`/privacy`) y documentación de la API (`/docs`).
