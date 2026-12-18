/**
 * Every text of the web app that a client component may show, in Spanish as the code has it, with its
 * English translation, under a file that uses it. TypeScript complains about any text missing here or in
 * `en.server.ts`, which holds those only server components show (they stay out of the browser).
 */
export const en = {
  // lib/errors.ts
  "Esa clave ya estaba revocada.":
    "That key was already revoked.",
  "Elige al menos un permiso para la clave.":
    "Choose at least one permission for the key.",
  "Escribe el texto del botón que abre la lista.":
    "Write the text of the button that opens the list.",
  "Escribe el mensaje antes de activarlo.":
    "Write the message before turning it on.",
  "El atajo solo puede tener letras sin tilde, números, - y _, hasta 30.":
    "The shortcut can only have unaccented letters, numbers, - and _, up to 30.",
  "Revisa las horas: deben verse como 08:30.":
    "Check the times: they should look like 08:30.",
  "Tu usuario aún no está listo. Recarga la página en unos segundos.":
    "Your user isn't ready yet. Reload the page in a few seconds.",
  "Puedes agregar hasta {0} direcciones web.":
    "You can add up to {0} websites.",
  "Usa una foto JPG, PNG, WebP o GIF.":
    "Use a JPG, PNG, WebP or GIF photo.",
  "No pudimos enviar el código. Inténtalo de nuevo en unos minutos.":
    "We couldn't send the code. Try again in a few minutes.",
  "Ahora no podemos enviar el código por ese medio. Elige otro.":
    "We can't send the code that way right now. Choose another.",
  "Esta cuenta es de una organización: pide la verificación para la organización.":
    "This account belongs to an organization: request verification for the organization.",
  "Esta cuenta usa el plan de su organización. Míralo en la organización.":
    "This account uses its organization's plan. See it in the organization.",
  "Esta persona administra la organización: ya tiene todos los permisos en todas sus cuentas.":
    "This person administers the organization: they already have every permission on all its accounts.",
  "El contacto necesita al menos un teléfono o un correo.":
    "The contact needs at least a phone number or an email.",
  "Un mensaje puede tener hasta {0} botones. Usa una lista para ofrecer más opciones.":
    "A message can have up to {0} buttons. Use a list to offer more options.",
  "Esa zona horaria no existe. Elige una de la lista.":
    "That time zone doesn't exist. Choose one from the list.",
  "Hay dos opciones iguales. Cambia una.":
    "Two options are the same. Change one.",
  "Elige un solo emoji.":
    "Choose a single emoji.",
  "Solo se pueden editar los mensajes con texto.":
    "Only messages with text can be edited.",
  "Un sticker se envía solo, sin texto ni archivos.":
    "A sticker is sent on its own, without text or files.",
  "Para que se vea una sola vez, envía solo una foto o un video.":
    "To be viewed only once, send a single photo or video on its own.",
  "Demasiadas búsquedas seguidas. Espera un minuto e inténtalo de nuevo.":
    "Too many searches in a row. Wait a minute and try again.",
  "Llegaste al límite de {0} mensajes por hora. Verifica la organización para quitarlo.":
    "You've reached the limit of {0} messages per hour. Verify the organization to remove it.",
  "Se acabaron los mensajes de hoy de tu plan. Vuelves a tener cupo mañana, o puedes cambiar de plan.":
    "You've used all of today's messages in your plan. You'll have more tomorrow, or you can change plans.",
  "Se acabaron los contactos nuevos de este mes de tu plan. Puedes seguir con quienes ya les escribiste, o cambiar de plan.":
    "You've used all of this month's new contacts in your plan. You can keep writing to the people you've already messaged, or change plans.",
  "Esta cuenta no puede enviar mensajes porque está suspendida o no fue aprobada.":
    "This account can't send messages because it's suspended or wasn't approved.",
  "El archivo es demasiado grande.": "The file is too large.",
  "Ese tipo de archivo no se puede enviar.": "That type of file can't be sent.",
  "El archivo no terminó de subir. Adjúntalo de nuevo.":
    "The file didn't finish uploading. Attach it again.",
  "El archivo no se pudo subir. Inténtalo de nuevo.": "The file couldn't be uploaded. Try again.",
  "Ese sticker ya no está disponible.": "That sticker is no longer available.",
  "Usa una imagen PNG, JPG, WebP o GIF.": "Use a PNG, JPG, WebP or GIF image.",
  "La imagen es demasiado pesada para un sticker. Prueba con una más corta o sencilla.":
    "The image is too heavy for a sticker. Try a shorter or simpler one.",
  "El paquete ya tiene 30 stickers. Crea otro para agregar más.":
    "The pack already has 30 stickers. Create another one to add more.",
  "Ya tienes 20 paquetes. Elimina alguno para crear otro.":
    "You already have 20 packs. Delete one to create another.",
  "La imagen debe pesar 5 MB o menos.": "The image must be 5 MB or smaller.",
  "No pudimos leer lo que enviaste. Recarga la página e inténtalo de nuevo.":
    "We couldn't read what you sent. Reload the page and try again.",
  "El mensaje al que respondes ya no existe.": "The message you're replying to no longer exists.",
  "Ya pasó el tiempo para cambiar este mensaje.": "It's too late to change this message.",
  "Puedes fijar hasta {0} conversaciones. Quita una para fijar otra.":
    "You can pin up to {0} conversations. Unpin one to pin another.",
  "La foto debe pesar 5 MB o menos.": "The photo must be 5 MB or smaller.",
  "La foto no terminó de subir. Inténtalo de nuevo.":
    "The photo didn't finish uploading. Try again.",
  "La foto debe ser una imagen.": "The photo must be an image.",
  "La organización necesita al menos una persona que la administre.":
    "The organization needs at least one admin.",
  "Ya hay una solicitud de verificación en revisión.":
    "There's already a verification request under review.",
  "Ya está verificada.": "It's already verified.",
  "Ya tienes una cuenta personal.": "You already have a personal account.",
  "Esta cuenta tiene demasiadas claves activas. Revoca alguna primero.":
    "This account has too many active keys. Revoke one first.",
  "La fecha de vencimiento debe ser futura.": "The expiration date must be in the future.",
  "Ya perteneces a esta organización.": "You already belong to this organization.",
  "Esta invitación se envió a otro correo. Entra con ese correo para aceptarla.":
    "This invitation was sent to another email. Sign in with that email to accept it.",
  "Esta invitación no es válida o ya venció. Pide que te envíen otra.":
    "This invitation isn't valid or has expired. Ask for a new one.",
  "Comprobación de que no eres un robot": "Robot check",
  "Confirma que no eres un robot antes de pedir el código.": "Confirm you are not a robot before asking for the code.",
  "No pudimos confirmar que no eres un robot. Inténtalo de nuevo.":
    "We couldn't confirm you are not a robot. Please try again.",
  "Demasiados intentos. Espera unos minutos y pide un código nuevo.":
    "Too many attempts. Wait a few minutes and ask for a new code.",
  "El código no es correcto o ya venció.": "The code is wrong or has expired.",
  "Escribe el número con el indicativo del país, por ejemplo +57 300 123 4567.":
    "Write the number with its country code, for example +57 300 123 4567.",
  "Ese número ya lo usa otro usuario. Entra con ese usuario, o usa otro número.":
    "Another user already has that number. Sign in as that user, or use another number.",
  "El código ya venció. Pide uno nuevo.": "The code has expired. Ask for a new one.",
  "Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo.":
    "Too many attempts in a row. Wait a moment and try again.",
  "Se crearon demasiadas cuentas nuevas en poco tiempo. Espera unos minutos e inténtalo de nuevo.":
    "Too many new accounts were created in a short time. Wait a few minutes and try again.",
  "La comprobación de que no eres un robot no responde. Inténtalo de nuevo en unos minutos.":
    "The robot check isn't responding. Try again in a few minutes.",
  "Todavía no podemos enviar códigos a números de ese país.":
    "We can't send codes to numbers in that country yet.",
  "Para agregar tu teléfono tienes que confirmar que eres tú.":
    "To add your phone, you have to confirm it's you.",
  "Tu plan no permite más cuentas en esta organización. Cambia de plan para agregar otra.":
    "Your plan doesn't allow more accounts in this organization. Change plans to add another.",
  "Revisa las direcciones web: deben verse como miempresa.com.":
    "Check the web addresses: they should look like mycompany.com.",
  "Otra cuenta ya usa ese nombre. Prueba con otro.":
    "Another account already uses that name. Try a different one.",
  "Para elegir el enlace, primero verifica la organización.":
    "To choose the link, verify the organization first.",
  "Usa solo letras sin tilde, números y guiones, entre 3 y 30.":
    "Use only unaccented letters, numbers and hyphens, between 3 and 30.",
  "No pudimos enviar tus datos. Inténtalo de nuevo en unos minutos.":
    "We couldn't send your details. Try again in a few minutes.",
  "Revisa el correo: parece que está incompleto.": "Check the email: it looks incomplete.",
  "Tu usuario no tiene acceso a la revisión de organizaciones.":
    "Your user doesn't have access to the organization review.",
  "Está suspendida. Escribe a soporte para reactivarla.":
    "It's suspended. Write to support to reactivate it.",
  "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.":
    "Can't reach the server. Check your internet and try again.",
  "No tienes permiso para hacer esto.": "You don't have permission to do this.",
  "No lo encontramos, o no tienes acceso.": "We couldn't find it, or you don't have access.",
  "Algo falló de nuestro lado. Inténtalo de nuevo.": "Something went wrong on our side. Try again.",
  // lib/labels.ts
  "Leer mensajes": "Read messages",
  "Enviar mensajes": "Send messages",
  Admin: "Admin",
  Miembro: "Member",
  "Leer y enviar mensajes": "Read and send messages",
  "Sin permisos": "No permissions",
  "Cliente {0}": "Customer {0}",

  Hoy: "Today",
  Ayer: "Yesterday",
  // lib/plans.ts
  Gratis: "Free",
  Premium: "Premium",
  Enterprise: "Enterprise",
  // app/layout.tsx
  "Mensajes entre organizaciones verificadas y sus clientes.":
    "Messages between verified organizations and their customers.",
  // components/SignIn.tsx
  Entrar: "Sign in",
  // components/AccountSwitcher.tsx
  "Configuración de la cuenta {0}": "Settings for the account {0}",
  "Cambiar de cuenta. Ahora: {0}": "Switch account. Current: {0}",
  "Todas las cuentas": "All accounts",
  "Aún no tienes organizaciones ni cuentas.": "You don't have any organizations or accounts yet.",
  "Los mensajes de todas juntas": "Messages from all of them together",
  Organización: "Organization",
  "Configuración de la organización {0}": "Settings for the organization {0}",
  "Cuenta de {0}": "Account of {0}",
  "Cuenta personal": "Personal account",
  "Crear o ver organizaciones": "Create or view organizations",
  // components/LanguageMenu.tsx
  "Idioma: {0}": "Language: {0}",
  Idioma: "Language",
  // components/ThemeOptions.tsx
  Tema: "Theme",
  Claro: "Light",
  Oscuro: "Dark",
  "Como el dispositivo": "Same as device",
  Apariencia: "Appearance",
  "Solo en este navegador.": "Only in this browser.",
  // components/SiteHeader.tsx
  Secciones: "Sections",
  Organizaciones: "Organizations",
  Personas: "People",
  Ingresar: "Sign in",
  Precios: "Pricing",
  // app/page.tsx




















  Cuentas: "Accounts",


  Verificada: "Verified",





  "Para organizaciones": "For organizations",

  "Crear mi organización": "Create my organization",
  "Ir a mis cuentas": "Go to my accounts",


  "sin leer": "unread",











  "Para personas": "For people",










  // components/SignInGate.tsx
  "Entrar o crear usuario": "Sign in or create a user",
  // components/StaffBar.tsx
  Mensajes: "Messages",
  "Cuentas personales": "Personal accounts",
  Principal: "Main",
  // app/admin/layout.tsx
  Revisión: "Review",


  // components/StatusBadge.tsx
  "Sin verificar": "Not verified",
  "No aprobada": "Not approved",
  Suspendida: "Suspended",
  // components/admin/ReviewQueue.tsx
  "Por revisar": "To review",
  Verificadas: "Verified",
  "No aprobadas": "Not approved",
  Suspendidas: "Suspended",
  Todas: "All",
  Filtrar: "Filter",
  "Cargando…": "Loading…",
  "No hay ninguna por revisar.": "Nothing to review.",
  "No hay ninguna con este estado.": "None with this status.",
  "Pidió verificación el {0}": "Asked for verification on {0}",
  "Creada el {0}": "Created on {0}",
  "No ha pedido verificación": "Hasn't asked for verification",
  // app/admin/accounts/page.tsx
  "No pudimos cargar las cuentas. Recarga la página.":
    "We couldn't load the accounts. Reload the page.",
  "Las cuentas de una organización se verifican con ella, no aquí.":
    "An organization's accounts are verified with it, not here.",
  // components/PlanUsage.tsx
  "{0} de {1}": "{0} of {1}",
  "{0} · sin límite": "{0} · no limit",
  "Contactos este mes": "Contacts this month",
  "Mensajes hoy": "Messages today",
  // components/admin/PlanPanel.tsx
  "Plan {0} guardado.": "{0} plan saved.",
  Plan: "Plan",
  "Plan asignado": "Assigned plan",
  "Contactos al mes": "Contacts per month",
  "Mensajes por día": "Messages per day",
  "Vacío, sin límite.": "Empty means no limit.",
  "Guardar plan": "Save plan",
  // components/admin/ApprovalPanel.tsx
  Verificar: "Verify",
  "No aprobar": "Don't approve",
  Suspender: "Suspend",
  "Volver a «Sin verificar»": "Back to “Not verified”",
  "Pidió verificación": "Asked for verification",
  "Reactivada sin verificar": "Reactivated without verification",
  "Cambio de plan": "Plan change",
  Solicitud: "Request",
  "No dejó ninguna nota.": "They didn't leave a note.",
  "Nota de la última decisión: {0}": "Note on the last decision: {0}",
  Decisión: "Decision",
  "Nota para quien pidió la verificación (opcional)":
    "Note for whoever asked for verification (optional)",
  "La recibe en el correo con la decisión.": "They get it in the email with the decision.",
  Historial: "History",
  "Todavía no hay solicitudes, decisiones ni cambios de plan.":
    "There are no requests, decisions or plan changes yet.",
  "Cambio a {0}": "Changed to {0}",
  "antes: {0}": "before: {0}",
  // app/admin/accounts/[id]/page.tsx
  "Volver a cuentas personales": "Back to personal accounts",
  "De {0}": "By {0}",
  // app/admin/organizations/page.tsx
  "No pudimos cargar las organizaciones. Recarga la página.":
    "We couldn't load the organizations. Reload the page.",
  // app/admin/organizations/[id]/page.tsx
  "¿Retirar el sticker «{0}»? Dejará de verse también en los mensajes ya enviados.":
    "Take down the sticker “{0}”? It will also disappear from messages already sent.",
  "No pudimos retirar el sticker. Inténtalo de nuevo.":
    "We couldn't take down the sticker. Try again.",
  "Volver a organizaciones": "Back to organizations",
  "Cuentas que quedan verificadas con ella": "Accounts verified along with it",
  "Aún no tiene cuentas.": "It doesn't have any accounts yet.",
  Stickers: "Stickers",
  "Los que subió la organización. Retira los que incumplan las reglas.":
    "The ones the organization uploaded. Take down any that break the rules.",
  "No ha subido stickers.": "It hasn't uploaded any stickers.",
  Retirar: "Take down",
  // app/account/layout.tsx
  "Mis mensajes": "My messages",
  // components/CustomerLogin.tsx
  WhatsApp: "WhatsApp",
  "No pudimos entrar. Inténtalo de nuevo.": "We couldn't sign you in. Try again.",
  "No pudimos enviar el código. Revisa el número e inténtalo de nuevo.":
    "We couldn't send the code. Check the number and try again.",
  "Enviando…": "Sending…",
  "Entrando…": "Signing in…",
  "Continuar como {0}": "Continue as {0}",
  "Entrar con otro usuario": "Sign in as another user",
  "Recibir código por WhatsApp": "Get the code on WhatsApp",
  "Recibir código por SMS": "Get the code by SMS",
  "Tu número de celular": "Your mobile number",
  "o con tu número de celular": "or with your mobile number",
  "o si lo prefieres": "or if you prefer",
  "Escribe tu número de celular y te enviamos un código para entrar.": "Type your mobile number and we'll send you a code to sign in.",
  "Te lo enviamos por {0} al {1}.": "We sent it by {0} to {1}.",
  "¿No te llegó?": "Didn't get it?",
  "Puedes pedir otro en {0} segundos.": "You can ask for another in {0} seconds.",
  "Enviar otro código": "Send another code",
  "Aquí llegan tus mensajes": "Your messages arrive here",
  "Cuando una organización te escriba, lo verás aquí. También puedes escribirle tú: elige una abajo.": "When an organization writes to you, you'll see it here. You can also write to one yourself: pick one below.",
  "Cuando una organización te escriba, lo verás aquí y te avisaremos.": "When an organization writes to you, you'll see it here and we'll let you know.",
  "¿A quién quieres escribirle?": "Who do you want to write to?",
  "Toca una organización para empezar a chatear.": "Tap an organization to start chatting.",
  "Buscar una organización": "Search for an organization",
  "No encontramos ninguna con ese nombre.": "We found none with that name.",
  "Entrar con Google o correo": "Sign in with Google or email",
  "¿Prefieres no esperar un código?": "Rather not wait for a code?",
  "Entra escribiendo por WhatsApp": "Sign in by writing on WhatsApp",
  "Confirma tu teléfono": "Confirm your phone",
  "Solo lo pedimos esta vez. Así encuentras lo que las organizaciones te escriben a tu número.":
    "We only ask for it once. That way you'll find what organizations write to your number.",
  "Escribe el código": "Enter the code",
  "mensaje de texto": "text message",
  Código: "Code",
  "No pudimos crear el código. Inténtalo de nuevo.": "We couldn't create the code. Try again.",
  "Envíanos este código por WhatsApp": "Send us this code on WhatsApp",
  "Ábrelo, envía el mensaje que ya está escrito y vuelve aquí. Entrarás sin hacer nada más.":
    "Open it, send the message that is already written and come back here. You'll be signed in without doing anything else.",
  "Abrir WhatsApp": "Open WhatsApp",
  "Esperando tu mensaje…": "Waiting for your message…",
  "También puedes escribir el código desde tu teléfono al {0}. No lo compartas con nadie.":
    "You can also send the code from your phone to {0}. Don't share it with anyone.",
  "Entrar de otra forma": "Sign in another way",
  "Usar otro número": "Use another number",
  // app/login/page.tsx
  "Entra a tus mensajes": "Sign in to your messages",
  // components/ThreadHeader.tsx
  "grabando audio…": "recording audio…",
  "Volver a los mensajes": "Back to messages",
  "escribiendo…": "typing…",
  "En línea · {0}": "Online · {0}",
  "En línea": "Online",
  "Buscar en esta conversación": "Search this conversation",
  // components/ConversationRow.tsx
  Archivados: "Archived",
  "Sin mensajes todavía": "No messages yet",
  Silenciada: "Muted",
  Fijada: "Pinned",
  "Opciones de {0}": "Options for {0}",
  "Dejar de fijar": "Unpin",
  Fijar: "Pin",
  "Dejar de silenciar": "Unmute",
  Silenciar: "Mute",
  Desarchivar: "Unarchive",
  Archivar: "Archive",
  // components/NotificationPrompt.tsx
  "No pudimos activar las notificaciones en este navegador.":
    "We couldn't turn on notifications in this browser.",
  "Para recibir notificaciones en tu iPhone, pulsa Compartir y luego Agregar a inicio.":
    "To get notifications on your iPhone, tap Share and then Add to Home Screen.",
  "Activa las notificaciones para enterarte cuando te escriban.":
    "Turn on notifications to know when someone writes to you.",
  "Activando…": "Turning on…",
  Activar: "Turn on",
  "Ahora no": "Not now",
  Entendido: "Got it",
  // components/CustomerInbox.tsx
  "No pudimos cargar tus mensajes. Recarga la página.":
    "We couldn't load your messages. Reload the page.",
  "No pudimos guardar el cambio. Inténtalo de nuevo.": "We couldn't save the change. Try again.",
  "No pudimos abrir la conversación. Inténtalo de nuevo.":
    "We couldn't open the conversation. Try again.",
  Salir: "Sign out",
  Conversaciones: "Conversations",
  "No hay conversaciones archivadas.": "There are no archived conversations.",
  "Aún no tienes conversaciones. Cuando una organización te escriba, aparecerá aquí.":
    "You don't have any conversations yet. When an organization writes to you, it will show up here.",
  "Escríbele a alguien más": "Write to someone else",
  // components/EmptyThread.tsx
  "Elige una conversación": "Choose a conversation",
  // components/AudioPlayer.tsx
  Pausar: "Pause",
  Reproducir: "Play",
  "Posición del audio": "Audio position",
  "Velocidad {0}. Cambiar": "Speed {0}. Change",
  // components/AttachmentView.tsx
  Imagen: "Image",
  Video: "Video",
  Audio: "Audio",
  Documento: "Document",
  "{0} no disponible. {1}": "{0} not available. {1}",
  Reintentar: "Try again",
  "Ver el video": "Watch the video",
  "Imagen adjunta, ábrela para verla completa": "Attached image, open it to see it in full",
  // components/EmojiPicker.tsx
  Caritas: "Smileys",
  "Animales y naturaleza": "Animals and nature",
  Comida: "Food",
  Viajes: "Travel",
  Actividades: "Activities",
  Objetos: "Objects",
  Símbolos: "Symbols",
  Banderas: "Flags",
  Recientes: "Recent",
  "Buscar emoji": "Search emoji",
  Categorías: "Categories",
  "No pudimos cargar los emojis. Revisa tu internet y abre esto de nuevo.":
    "We couldn't load the emojis. Check your internet and open this again.",
  "No hay emojis con «{0}».": "No emojis match “{0}”.",
  // components/StickerPicker.tsx
  "No pudimos cargar los stickers.": "We couldn't load the stickers.",
  Favoritos: "Favorites",
  "Paquetes de stickers": "Sticker packs",
  "Enviar sticker {0}": "Send sticker {0}",
  "Emojis, stickers y GIFs": "Emojis, stickers and GIFs",
  "GIFs": "GIFs",
  "Qué buscar": "What to search",
  "Buscar en KLIPY": "Search KLIPY",
  "Los GIFs no están disponibles por ahora.": "GIFs aren't available right now.",
  "No pudimos cargar los GIFs.": "We couldn't load the GIFs.",
  "No encontramos nada con esa búsqueda.": "Nothing matched that search.",
  "Enviar GIF {0}": "Send GIF {0}",




  "GIF: {0}": "GIF: {0}",
  // components/VoiceRecorder.tsx
  "Permite el micrófono en tu navegador para grabar una nota de voz.":
    "Allow the microphone in your browser to record a voice message.",
  "No encontramos un micrófono en este dispositivo.":
    "We couldn't find a microphone on this device.",
  "No pudimos grabar en este navegador.": "We couldn't record in this browser.",
  "Nota de voz": "Voice message",
  "Descartar nota de voz": "Discard voice message",
  "Preparando el micrófono…": "Getting the microphone ready…",
  "Enviar nota de voz": "Send voice message",
  // components/Composer.tsx
  "Puedes enviar hasta {0} archivos por mensaje.": "You can send up to {0} files per message.",
  "No se puede enviar «{0}»: ese tipo de archivo no está permitido.":
    "“{0}” can't be sent: that type of file isn't allowed.",
  "«{0}» pasa del límite de {1}.": "“{0}” is over the {1} limit.",
  "«{0}» está vacío.": "“{0}” is empty.",
  "Cancelar edición": "Cancel editing",
  "Cancelar respuesta": "Cancel reply",
  "Archivos por enviar": "Files to send",
  "Quitar {0}": "Remove {0}",
  "Preparando…": "Getting ready…",
  "Adjuntar fotos, videos, audios o documentos": "Attach photos, videos, audio or documents",
  Mensaje: "Message",
  "Añade un comentario": "Add a comment",
  "Escribe un mensaje": "Write a message",
  "Guardar cambio": "Save change",
  Enviar: "Send",
  "Grabar nota de voz": "Record a voice message",
  "Este navegador no permite grabar notas de voz.": "This browser can't record voice messages.",
  "Qué mostrar": "What to show",
  Emojis: "Emojis",
  // components/ForwardDialog.tsx
  "No pudimos cargar tus conversaciones. Inténtalo de nuevo.":
    "We couldn't load your conversations. Try again.",
  "No pudimos reenviar el mensaje. Inténtalo de nuevo.":
    "We couldn't forward the message. Try again.",
  "Reenviar a…": "Forward to…",
  Cerrar: "Close",
  "Buscar a quién reenviar": "Search who to forward to",
  Nombre: "Name",
  "No hay conversaciones con ese nombre.": "No conversations with that name.",
  "Hasta {0} conversaciones": "Up to {0} conversations",
  "Reenviando…": "Forwarding…",
  "Reenviar a {0}": "Forward to {0}",
  Reenviar: "Forward",
  // components/MediaViewer.tsx
  "No pudimos cargar el archivo. {0}": "We couldn't load the file. {0}",
  "Imagen adjunta": "Attached image",
  Descargar: "Download",
  "Fotos y videos": "Photos and videos",
  Anterior: "Previous",
  Siguiente: "Next",
  // components/MessageBubble.tsx
  Enviado: "Sent",
  Entregado: "Delivered",
  Leído: "Read",
  "Tú:": "You:",
  "Respuesta:": "Reply:",
  Reenviado: "Forwarded",
  "Sticker: {0}": "Sticker: {0}",
  "Eliminaste este mensaje": "You deleted this message",
  "Se eliminó este mensaje": "This message was deleted",
  "En respuesta a": "In reply to",
  Editado: "Edited",
  "Opciones del mensaje": "Message options",
  "Reacciones: {0}": "Reactions: {0}",
  "No se pudo enviar.": "Couldn't be sent.",
  Eliminar: "Delete",
  Subiendo: "Uploading",
  Cancelar: "Cancel",
  Enviando: "Sending",
  // components/MessageMenu.tsx
  "¿Eliminar este mensaje para todos?": "Delete this message for everyone?",
  "Eliminar para todos": "Delete for everyone",
  Reaccionar: "React",
  "Quitar reacción {0}": "Remove reaction {0}",
  "Reaccionar con {0}": "React with {0}",
  "Más emojis": "More emojis",
  Responder: "Reply",
  Copiar: "Copy",
  "Quitar de favoritos": "Remove from favorites",
  "Agregar a favoritos": "Add to favorites",
  Editar: "Edit",
  // components/ThreadSearch.tsx
  "Sin resultados": "No results",
  "Buscar aquí": "Search here",
  "No se pudo buscar": "Couldn't search",
  "Resultado más antiguo": "Older result",
  "Resultado más reciente": "Newer result",
  "Cerrar la búsqueda": "Close search",
  // components/Thread.tsx
  "Mensaje nuevo de {0}: {1}": "New message from {0}: {1}",
  "No pudimos cargar la conversación. Recarga la página.":
    "We couldn't load the conversation. Reload the page.",
  "No pudimos cambiar el mensaje. Inténtalo de nuevo.":
    "We couldn't change the message. Try again.",
  "No pudimos eliminar el mensaje. Inténtalo de nuevo.":
    "We couldn't delete the message. Try again.",
  "No pudimos guardar tu reacción. Inténtalo de nuevo.":
    "We couldn't save your reaction. Try again.",
  Tú: "You",
  "Suelta aquí los archivos para enviarlos": "Drop the files here to send them",
  "Ver mensajes anteriores": "See earlier messages",
  "Escribe el primer mensaje de esta conversación.":
    "Write the first message in this conversation.",
  "1 mensaje sin leer": "1 unread message",
  "{0} mensajes sin leer": "{0} unread messages",
  "Ir al mensaje más reciente": "Go to the latest message",
  "No pudimos cambiar tus favoritos. Inténtalo de nuevo.":
    "We couldn't change your favorites. Try again.",
  "Editar mensaje": "Edit message",
  "Mensaje reenviado.": "Message forwarded.",
  // components/CustomerThread.tsx
  Conversación: "Conversation",
  // components/NewMessage.tsx
  Teléfono: "Phone",
  "Teléfono del cliente": "Customer's phone",
  "Con indicativo: +57 300 123 4567": "With the country code: +57 300 123 4567",
  Correo: "Email",
  "Correo del cliente": "Customer's email",
  "Por ejemplo: laura@correo.com": "For example: laura@email.com",
  "Documento de identidad": "ID document",
  "Documento de identidad del cliente": "Customer's ID document",
  "Cédula, pasaporte u otro documento": "National ID, passport or another document",
  "No pudimos enviar el mensaje. Revisa el dato del cliente e inténtalo de nuevo.":
    "We couldn't send the message. Check the customer's details and try again.",
  "Desde la cuenta": "From account",
  "Buscar al cliente por": "Find the customer by",
  "Nombre (opcional)": "Name (optional)",
  "Solo lo ve tu equipo. Sirve para encontrar la conversación.":
    "Only your team sees it. It helps you find the conversation.",
  "Enviar mensaje": "Send message",
  "Identificador del contacto": "Contact identifier",
  "El que tu organización le dio: código de cliente, número de afiliado…":
    "The one your organization gave them: customer code, member number…",
  "Ningún contacto de esta cuenta tiene ese identificador. Escríbele por su teléfono o correo y guárdaselo ahí.":
    "No contact of this account has that identifier. Write to them by phone or email and save it there.",
  "A quién le escribes": "Who you're writing to",
  "Un contacto": "One contact",
  "Varios, desde Excel o CSV": "Several, from Excel or CSV",
  "Solo encuentra a contactos a los que ya les guardaste ese identificador en esta cuenta.":
    "It only finds contacts you've already saved that identifier for in this account.",
  "Identificador del contacto (opcional)": "Contact identifier (optional)",
  "El número con el que tu organización lo reconoce: código de cliente, número de afiliado… Solo lo ve tu equipo, y luego puedes buscarlo con él.":
    "The number your organization knows them by: customer code, member number… Only your team sees it, and you can search for them with it later.",
  // components/BulkMessage.tsx
  "Ningún contacto de esta cuenta tiene ese identificador.": "No contact of this account has that identifier.",
  "No pudimos enviarle el mensaje.": "We couldn't send them the message.",
  "Enviando {0} de {1}…": "Sending {0} of {1}…",
  "Listo: le enviamos el mensaje a 1 persona.": "Done: we sent the message to 1 person.",
  "Listo: les enviamos el mensaje a {0} personas.": "Done: we sent the message to {0} people.",
  "Nos detuvimos y {0} personas se quedaron sin el mensaje:": "We stopped and {0} people didn't get the message:",
  "A 1 persona no le llegó": "1 person didn't get it",
  "A {0} personas no les llegó": "{0} people didn't get it",
  "Enviar otro": "Send another",
  "Cada fila es una persona, con su celular, su correo o su número de documento. Si tienes una columna «Identificador» o «Código de cliente», se lo guardamos a cada contacto, y con ella sola encontramos a los que ya lo tienen.":
    "Each row is one person, with their mobile, email or ID number. If you have an \"Identifier\" or \"Customer code\" column, we save it to each contact, and with it alone we find the ones that already have it.",
  "{0} traen identificador del contacto.": "{0} come with a contact identifier.",
  "Solo se usarán las primeras {0}: es lo máximo de una vez.": "Only the first {0} will be used: that's the most at once.",
  "A quien le escribas por primera vez le llega como solicitud: hasta que responda o la acepte puedes enviarle {0} mensajes.":
    "Anyone you write to for the first time gets it as a request: until they reply or accept it you can send them {0} messages.",
  "Enviar a 1 persona": "Send to 1 person",
  "Enviar a {0} personas": "Send to {0} people",
  // components/StaffInbox.tsx
  Escribir: "Write",
  "Buscar conversaciones": "Search conversations",
  "Nombre, teléfono o mensaje": "Name, phone or message",
  "Para buscar por teléfono escribe al menos los últimos 7 números.":
    "To search by phone, enter at least the last 7 digits.",
  "No hay conversaciones con «{0}».": "No conversations match “{0}”.",
  "Para enviar mensajes necesitas una cuenta. {0}.": "You need an account to send messages. {0}.",
  "Crea la primera": "Create the first one",
  "Aún no hay conversaciones. Pulsa Escribir para empezar la primera.":
    "There are no conversations yet. Press Write to start the first one.",
  "Aún no hay conversaciones en tus cuentas.": "There are no conversations in your accounts yet.",
  "Cargar más": "Load more",
  // app/conversations/page.tsx

  // components/CustomerName.tsx
  "Identificador del contacto, solo lo ve tu equipo": "Contact identifier, only your team sees it",
  "Identificador (código de cliente…)": "Identifier (customer code…)",
  "ID {0}": "ID {0}",
  "Editar contacto": "Edit contact",
  "Ese identificador ya lo tiene otro contacto de esta cuenta.": "Another contact of this account already has that identifier.",
  "Poner nombre": "Add a name",
  "No pudimos guardar el nombre. Inténtalo de nuevo.": "We couldn't save the name. Try again.",
  "Nombre del cliente, solo lo ve tu equipo": "Customer's name, only your team sees it",
  "Nombre del cliente": "Customer's name",
  "Guardando…": "Saving…",
  "Guardar nombre": "Save name",
  // app/conversations/[id]/page.tsx
  "Respondes como {0}": "You reply as {0}",
  Cliente: "Customer",
  // app/invites/accept/page.tsx
  "A este enlace le falta la invitación. Ábrelo de nuevo desde el correo que recibiste.":
    "The invitation is missing from this link. Open it again from the email you received.",
  "Entra o crea un usuario con el mismo correo donde recibiste la invitación.":
    "Sign in or create a user with the same email that received the invitation.",
  "Aceptando…": "Accepting…",
  "Aceptar invitación": "Accept invitation",
  "Te invitaron a una organización": "You've been invited to an organization",
  // components/LinkStart.tsx
  "Hora local allá: {0}": "Local time there: {0}",
  "Abriendo…": "Opening…",
  "Escribirle a {0}": "Write to {0}",
  "Entra para escribirle": "Sign in to write",
  // app/m/[name]/page.tsx



  "Sitios web": "Websites",




  // app/panel/layout.tsx


  // components/ScopeLink.tsx
  "Ver los mensajes de {0}": "View messages for {0}",
  "Ver mensajes": "View messages",
  // app/panel/page.tsx
  "No pudimos crear la organización. Inténtalo de nuevo.":
    "We couldn't create the organization. Try again.",
  "No pudimos crear la cuenta. Inténtalo de nuevo.": "We couldn't create the account. Try again.",
  "No pudimos cargar tus organizaciones. Recarga la página.":
    "We couldn't load your organizations. Reload the page.",
  "Entraste como {0}": "Signed in as {0}",
  "Tus organizaciones": "Your organizations",
  "Aún no perteneces a ninguna. Crea la tuya o pide que te inviten por correo.":
    "You don't belong to any yet. Create your own or ask to be invited by email.",
  Configuración: "Settings",
  "Nombre de la nueva organización": "Name of the new organization",
  "Crear organización": "Create organization",
  "Cuentas que puedes usar": "Accounts you can use",
  "Es solo tuya: nadie más puede leerla ni usarla.":
    "It's yours alone: nobody else can read or use it.",
  "Nombre que verán tus clientes": "Name your customers will see",
  "Crear cuenta personal": "Create personal account",
  // components/settings/AccountSettings.tsx
  "Volver a la organización": "Back to the organization",
  "Volver a cuentas": "Back to accounts",
  "De una organización": "Belongs to an organization",
  Personal: "Personal",
  "Puedes usar esta cuenta ({0}), pero solo quien administra la organización puede cambiarla.":
    "You can use this account ({0}), but only an organization admin can change it.",
  Perfil: "Profile",
  Enlace: "Link",
  Verificación: "Verification",
  "Quién la usa": "Who uses it",
  "Claves de API": "API keys",
  "IA y MCP": "AI and MCP",
  // components/PhotoField.tsx
  "Cambiar foto": "Change photo",
  "Subir foto": "Upload photo",
  "Quitar foto": "Remove photo",
  // components/SearchSelect.tsx
  "Busca país o código": "Search country or code",
  "Nada coincide con «{0}».": "Nothing matches “{0}”.",
  "{0} resultados": "{0} results",
  // components/settings/WebsitesField.tsx
  "Sitio web {0}": "Website {0}",
  "Quitar el sitio web {0}": "Remove website {0}",
  Quitar: "Remove",
  "Agregar otro sitio web": "Add another website",
  "Hasta {0}. Tus clientes los ven en tu enlace.":
    "Up to {0}. Your customers see them on your link.",
  // app/panel/accounts/[id]/page.tsx
  "Es lo que ven tus clientes cuando les escribes.":
    "This is what your customers see when you write to them.",
  "Es la misma foto de tu usuario. Hasta 5 MB.": "It's your user's own photo. Up to 5 MB.",
  "Usa la foto de la organización.": "It uses the organization's photo.",
  "Hasta 5 MB.": "Up to 5 MB.",
  "Foto actualizada.": "Photo updated.",
  "Foto quitada.": "Photo removed.",
  "Al cambiar el nombre, la organización vuelve a revisión: pierde la verificación hasta que el equipo de Mensaju apruebe el nombre nuevo.":
    "Changing the name puts the organization back under review: it loses its verification until the Mensaju team approves the new name.",
  "Perfil guardado.": "Profile saved.",
  Descripción: "Description",
  País: "Country",
  "Escribe para buscar": "Type to search",
  "Tus clientes lo ven en tu enlace.": "Your customers see it on your link.",
  "Zona horaria": "Time zone",
  "Busca por ciudad, país o GMT": "Search by city, country or GMT",
  "Si un cliente abre tu enlace desde otra zona, le decimos qué hora es allá.":
    "If a customer opens your link from another time zone, we tell them what time it is there.",
  "El del navegador": "The browser's",
  "El de la organización": "The organization's",
  "La aplicación sale en este idioma a quienes usan la cuenta, y tu enlace a tus clientes.":
    "The app appears in this language to those who use the account, and so does your link to your customers.",
  "La aplicación sale en este idioma a tu equipo, y lo hablan las cuentas que no elijan otro.":
    "The app appears in this language to your team, and accounts that don't choose another speak it.",
  "Guardar perfil": "Save profile",
  // app/panel/accounts/[id]/access/page.tsx
  "Tu cuenta personal es solo tuya: nadie más puede leerla ni usarla.":
    "Your personal account is yours alone: nobody else can read or use it.",
  "Quién puede usar esta cuenta": "Who can use this account",
  "Quien administra la organización siempre tiene acceso. Un miembro sin permisos no ve la cuenta.":
    "Organization admins always have access. A member without permissions doesn't see the account.",
  "Acceso completo": "Full access",
  "Permisos guardados.": "Permissions saved.",
  // app/panel/accounts/[id]/link/page.tsx
  "Enlace para escribirte": "Link to write to you",
  "Quien lo abra llega directo a una conversación con {0}. Ponlo en tu sitio web o en tus redes.":
    "Whoever opens it goes straight to a conversation with {0}. Put it on your website or social media.",
  Copiado: "Copied",
  "Copiar enlace": "Copy link",
  Abrir: "Open",
  "Campaña (opcional)": "Campaign (optional)",
  "Marca de dónde llega cada cliente. Quedan guardadas con la conversación y las consultas por la API.":
    "Tag where each customer comes from. It is saved with the conversation and you can read it through the API.",
  "Origen, por ejemplo instagram": "Source, for example instagram",
  "Medio, por ejemplo anuncio": "Medium, for example ad",
  "Campaña, por ejemplo navidad": "Campaign, for example christmas",
  "Mensaje ya escrito (opcional)": "Prewritten message (optional)",
  "Tu cliente lo encuentra listo para enviar y lo puede cambiar. Puedes hacer un enlace por producto.":
    "Your customer finds it ready to send and can change it. You can make one link per product.",
  "Nombre del enlace": "Link name",
  "Enlace guardado.": "Link saved.",
  "De {0} a {1} letras sin tilde, números o guiones.":
    "{0} to {1} unaccented letters, numbers or hyphens.",
  "Si lo cambias, el enlace anterior sigue funcionando.":
    "If you change it, the old link keeps working.",
  organizacion: "organization",
  "Mientras la organización no esté verificada, el enlace es una secuencia al azar. Al verificarla pasa a ser {0}/m/<organización>/<canal>, y este sigue funcionando.":
    "While the organization isn't verified, the link is a random sequence. Once verified it becomes {0}/m/<organization>/<channel>, and this one keeps working.",
  "Disponible.": "Available.",
  "Ya está en uso.": "Already taken.",
  "Ese nombre no sirve.": "That name won't work.",
  "Usar {0}": "Use {0}",
  "Verificar la organización": "Verify the organization",
  // components/CodeBlock.tsx
  TU_CLAVE: "YOUR_KEY",
  // components/settings/Fields.tsx
  "Qué es": "What it is",
  // components/settings/McpGuide.tsx
  "Conecta tu asistente de inteligencia artificial a una cuenta y pídele, por ejemplo, «¿qué clientes están esperando respuesta?» o «respóndele a Laura que su pedido sale mañana». Sirve con los asistentes compatibles con MCP, un estándar para conectar la IA con otros servicios.":
    "Connect your AI assistant to an account and ask it, for example, “which customers are waiting for a reply?” or “tell Laura her order ships tomorrow”. It works with assistants that support MCP, a standard for connecting AI to other services.",
  "Dirección del servidor": "Server address",
  "1. Crea una clave para tu asistente": "1. Create a key for your assistant",
  "Crea una clave solo para esto, para poder revocarla sin afectar lo demás. Los permisos deciden qué puede hacer:":
    "Create a key just for this, so you can revoke it without affecting anything else. The permissions decide what it can do:",
  Permiso: "Permission",
  "Leer mensajes: ver y buscar conversaciones, leerlas y marcarlas como leídas.":
    "Read messages: view and search conversations, read them and mark them as read.",
  "Para que solo consulte, sin escribirle a nadie, marca únicamente «Leer mensajes».":
    "To let it only look things up, without writing to anyone, check only “Read messages”.",
  "2. Conéctala": "2. Connect it",
  "Agrega un servidor MCP en tu asistente con la dirección de arriba y el encabezado {0} con el valor {1}. Cambia {2} por la clave completa.":
    "Add an MCP server to your assistant with the address above and the header {0} with the value {1}. Replace {2} with the full key.",
  "{0}, como Cursor, suele ser así. En VS Code, escribe {1} en lugar de {2}.":
    "{0}, like Cursor, it usually looks like this. In VS Code, write {1} instead of {2}.",
  "En los programas que usan un archivo de configuración":
    "In programs that use a configuration file",
  "{0} en los ajustes de conectores, agrega un conector personalizado y pega la dirección del servidor. Como forma de inicio de sesión elige {1}, pega la clave y envíala como {2}. Si no ves esa opción, elige {3} y agrega el encabezado en {4}. En los planes Team y Enterprise lo agrega un propietario de la organización en Claude, y todo el equipo usa la misma clave.":
    "{0} in the connector settings, add a custom connector and paste the server address. As the sign-in method choose {1}, paste the key and send it as {2}. If you don't see that option, choose {3} and add the header under {4}. On Team and Enterprise plans, an owner of the organization in Claude adds it, and the whole team uses the same key.",
  "En Claude, en la web o en la aplicación:": "In Claude, on the web or in the app:",
  "En Claude Code:": "In Claude Code:",
  "Los asistentes que solo aceptan iniciar sesión con OAuth, como ChatGPT, todavía no se pueden conectar.":
    "Assistants that only accept signing in with OAuth, like ChatGPT, can't be connected yet.",
  "Qué puede hacer": "What it can do",
  Herramienta: "Tool",
  "Ver qué cuenta está conectada, si está verificada, su país y zona horaria, su enlace público y qué permisos tiene la clave.":
    "See which account is connected, whether it's verified, its country and time zone, its public link and what permissions the key has.",
  "Ver las conversaciones, o buscarlas por nombre, teléfono, texto o el identificador del contacto.":
    "See the conversations, or search them by name, phone, text or the contact's identifier.",
  "Leer una conversación. De los archivos solo ve datos como el tipo y el nombre.":
    "Read a conversation. For files, it only sees details like the type and name.",
  "Buscar un texto dentro de una conversación.": "Search for text within a conversation.",
  "Marcar como leído lo que escribió el cliente.": "Mark what the customer wrote as read.",
  "Responder en una conversación.": "Reply in a conversation.",
  "Escribirle a un cliente por su teléfono, correo o documento, y guardarle tu identificador.":
    "Write to a customer by phone, email or ID document, and save your identifier for them.",
  "Corregir un mensaje de la cuenta, hasta 15 minutos después de enviarlo.":
    "Correct a message from the account, up to 15 minutes after sending it.",
  "Revisa cada mensaje antes de aprobarlo: le llega al cliente de inmediato. Un cliente puede escribir textos que intenten darle órdenes a la IA. Se los entregamos marcados como datos, pero eso no lo evita siempre, así que no permitas envíos sin confirmación. El asistente que conectes recibe el contenido de las conversaciones que lee.":
    "Review every message before approving it: it reaches the customer immediately. A customer can write text that tries to give the AI orders. We hand it over marked as data, but that doesn't always prevent it, so don't allow sending without confirmation. The assistant you connect receives the content of the conversations it reads.",
  // app/panel/accounts/[id]/mcp/page.tsx
  "Entra a {0} de esta cuenta.": "Go to {0} for this account.",
  // components/settings/PlanSection.tsx
  "Plan {0}": "{0} plan",
  "Un contacto es cada cliente distinto al que le escribes en el mes. Los mensajes que recibes no cuentan.":
    "A contact is each different customer you write to in the month. Messages you receive don't count.",
  "Los mensajes se renuevan a la medianoche y los contactos el primer día del mes, hora de Colombia.":
    "Messages reset at midnight and contacts on the first day of the month, Colombian time.",
  "Ver otros planes": "See other plans",
  // app/panel/accounts/[id]/plan/page.tsx
  "Las cuentas comparten el plan de su organización.": "Accounts share their organization's plan.",
  "Ver el plan de la organización": "See the organization's plan",
  // app/panel/accounts/[id]/tokens/page.tsx
  "Sirven para enviar o leer mensajes de esta cuenta desde tu propio servidor, con el encabezado {0}. También puedes usarlas para {1}.":
    "Use them to send or read this account's messages from your own server, with the header {0}. You can also use them for {1}.",
  "conectar un asistente de IA": "connecting an AI assistant",
  "Ver la documentación": "See the documentation",
  "Copia ahora la clave «{0}». No la volveremos a mostrar.":
    "Copy the key “{0}” now. We won't show it again.",
  "Copiar clave": "Copy key",
  "Ya la guardé": "I've saved it",
  Clave: "Key",
  Permisos: "Permissions",
  "Último uso": "Last used",
  Acciones: "Actions",
  revocada: "revoked",
  vencida: "expired",
  "vence el {0}": "expires on {0}",
  "La clave necesita al menos un permiso.": "The key needs at least one permission.",
  "Nunca usada": "Never used",
  "¿Revocar «{0}»? Lo que la use dejará de funcionar de inmediato.":
    "Revoke “{0}”? Whatever uses it will stop working immediately.",
  "Clave revocada.": "Key revoked.",
  Revocar: "Revoke",
  "Crear una clave": "Create a key",
  "Para reconocerla después, por ejemplo: servidor de facturación":
    "So you recognize it later, for example: billing server",
  "Permisos de la clave": "Key permissions",
  Vencimiento: "Expiration",
  "1 hora": "1 hour",
  "1 día": "1 day",
  "1 mes": "1 month",
  "6 meses": "6 months",
  "1 año": "1 year",
  "Sin vencimiento": "No expiration",
  "Otra fecha": "Another date",
  "Vence el": "Expires on",
  "Crear clave": "Create key",
  // components/VerificationCard.tsx
  "Hasta que la verifiquemos puede enviar 20 mensajes por hora y no aparece en el directorio de los clientes.":
    "Until we verify it, it can send 20 messages per hour and doesn't appear in the customers' directory.",
  "Tiene el sello, aparece en el directorio de los clientes y envía mensajes sin límite por hora.":
    "It has the badge, appears in the customers' directory and sends messages with no hourly limit.",
  "No la aprobamos. Corrige lo que dice la nota y pide otra revisión.":
    "We didn't approve it. Fix what the note says and ask for another review.",
  "Está suspendida y no puede enviar mensajes. Escribe a soporte para reactivarla.":
    "It's suspended and can't send messages. Write to support to reactivate it.",
  "Nota de la revisión:": "Review note:",
  "En revisión desde el {0}. Te avisaremos por correo cuando haya una decisión.":
    "Under review since {0}. We'll email you when there's a decision.",
  "A qué se dedica, su sitio web y qué mensajes va a enviar.":
    "What it does, its website and what messages it will send.",
  "Pedir otra revisión": "Ask for another review",
  "Pedir verificación": "Ask for verification",
  // app/panel/accounts/[id]/verification/page.tsx
  "Esta cuenta está verificada porque su organización lo está.":
    "This account is verified because its organization is.",
  "Las cuentas se verifican junto con su organización.":
    "Accounts are verified along with their organization.",
  "Ver la verificación de la organización": "See the organization's verification",
  "Cuéntanos sobre tu cuenta": "Tell us about your account",
  "Solicitud enviada. Te avisaremos por correo cuando haya una decisión.":
    "Request sent. We'll email you when there's a decision.",
  // components/settings/OrganizationSettings.tsx
  Equipo: "Team",
  "Documentación de la API": "API documentation",
  "Solo quien administra la organización puede ver esta sección.":
    "Only an organization admin can see this section.",
  // app/panel/organizations/[id]/page.tsx
  "Mientras no esté verificada, puede enviar hasta 20 mensajes por hora.":
    "Until it's verified, it can send up to 20 messages per hour.",
  "Cada cuenta es un contacto distinto para tus clientes.":
    "Each account is a separate contact for your customers.",
  "Crea la primera, por ejemplo Ventas o Soporte. Es el contacto que verán tus clientes.":
    "Create the first one, for example Sales or Support. It's the contact your customers will see.",
  "Todavía no tienes acceso a ninguna cuenta. Pídeselo a quien administra la organización.":
    "You don't have access to any account yet. Ask an organization admin.",
  "Cuenta creada.": "Account created.",
  "Nombre de la nueva cuenta": "Name of the new account",
  "Crear cuenta": "Create account",
  "¿Salir de {0}? Perderás el acceso a sus cuentas.":
    "Leave {0}? You'll lose access to its accounts.",
  "Saliste de la organización.": "You left the organization.",
  "Salir de la organización": "Leave the organization",
  // components/ApiDocs.tsx











































  Tipo: "Type",






























































  "Editar el perfil":
    "Edit the profile",
  // app/panel/organizations/[id]/profile/page.tsx
  "Perfil de la organización": "Organization profile",
  "Hasta 5 MB. También la usan las cuentas que no tengan foto propia.":
    "Up to 5 MB. Accounts without a photo of their own use it too.",
  // app/panel/organizations/[id]/stickers/page.tsx
  "Sticker agregado.": "Sticker added.",
  "Stickers agregados.": "Stickers added.",
  "Los paquetes que crees aparecen en todas las conversaciones de la organización, y tus clientes también pueden usarlos. Los de Mensaju siempre están disponibles.":
    "The packs you create appear in all the organization's conversations, and your customers can use them too. Mensaju's are always available.",
  "Paquete creado. Ahora agrégale stickers.": "Pack created. Now add stickers to it.",
  "Nombre del nuevo paquete": "Name of the new pack",
  "Crear paquete": "Create pack",
  "Paquete {0}": "Pack {0}",
  "{0} de {1} stickers": "{0} of {1} stickers",
  "Agrega imágenes PNG, JPG, WebP o GIF de hasta 5 MB. Se ven mejor cuadradas y con fondo transparente. El nombre del archivo describe el sticker a quienes no pueden verlo.":
    "Add PNG, JPG, WebP or GIF images of up to 5 MB. They look best square and with a transparent background. The file name describes the sticker to people who can't see it.",
  "Quitar sticker {0}": "Remove sticker {0}",
  "Sticker quitado. Sigue viéndose en los mensajes donde ya se envió.":
    "Sticker removed. It still shows in messages where it was already sent.",
  "Subiendo {0} de {1}…": "Uploading {0} of {1}…",
  "Agregar stickers": "Add stickers",
  "¿Eliminar el paquete {0}? Los mensajes ya enviados conservan sus stickers.":
    "Delete the pack {0}? Messages already sent keep their stickers.",
  "Paquete eliminado.": "Pack deleted.",
  "Eliminar paquete": "Delete pack",
  // app/panel/organizations/[id]/team/page.tsx
  "Quien administra controla todas las cuentas. Los miembros solo ven las cuentas a las que les des acceso.":
    "Admins control all the accounts. Members only see the accounts you give them access to.",
  "Es la única persona que administra": "They're the only admin",
  "Rol de {0}": "Role of {0}",
  "Rol actualizado.": "Role updated.",
  "Quitar a {0}": "Remove {0}",
  "¿Quitar a {0} de {1}?": "Remove {0} from {1}?",
  "{0} ya no está en la organización.": "{0} is no longer in the organization.",
  "Invitar a alguien": "Invite someone",
  "Invitación enviada. Vence en 7 días.": "Invitation sent. It expires in 7 days.",
  Rol: "Role",
  "Enviar invitación": "Send invitation",
  // app/panel/organizations/[id]/verification/page.tsx
  "Cuéntanos sobre tu organización": "Tell us about your organization",
  // components/Plans.tsx
  "Desde gratis": "From free",
  "Recibir y responder los mensajes de las organizaciones no cuesta nada, nunca. Con tu cuenta personal también puedes escribirle a quien quieras dentro de los límites del plan Gratis.": "Receiving and replying to messages from organizations never costs anything. With your personal account you can also write to anyone you like, within the limits of the Free plan.",
  "Empiezas sin pagar y pasas a Premium o Enterprise cuando necesitas más contactos, mensajes o cuentas. Estos son los planes:": "Start without paying and move to Premium or Enterprise when you need more contacts, messages or accounts. These are the plans:",
  "{0} contactos al mes": "{0} contacts per month",
  "{0} mensajes por día": "{0} messages per day",
  "{0} cuenta por organización": "{0} account per organization",
  "{0} cuentas por organización": "{0} accounts per organization",
  "Empieza gratis y crece con tus clientes.": "Start free and grow with your customers.",
  "Un solo plan cubre a toda la organización. Tus clientes no pagan por escribirte.":
    "A single plan covers the whole organization. Your customers don't pay to write to you.",
  "Para empezar a atender hoy.": "To start replying today.",
  "Para equipos que conversan todo el día.": "For teams that chat all day long.",
  "Pedir Premium": "Ask for Premium",
  "Para cuando ya no caben en un plan.": "For when a plan is no longer enough.",
  "{0} Cuentas ilimitadas. Acordamos contigo los contactos y los mensajes.":
    "{0} Unlimited accounts. We agree on contacts and messages with you.",
  "A tu medida": "Made to measure",
  Contáctanos: "Contact us",
  "Cada punto son {0} contactos.": "Each dot is {0} contacts.",
  "Cómo se cuenta": "How it's counted",
  Contactos: "Contacts",
  "Cada cliente distinto al que le escribes en el mes. Aunque hablen todos los días, sigue siendo uno.":
    "Each different customer you write to in the month. Even if you talk every day, it's still one.",
  "Los que envía tu equipo, también desde la API. Los que te escriben tus clientes no cuentan.":
    "The ones your team sends, including through the API. The ones your customers write to you don't count.",
  "Cada área con la que hablan tus clientes, como Ventas o Soporte, con su propio nombre y su foto.":
    "Each area your customers talk to, like Sales or Support, with its own name and photo.",
  "Si llegas al límite": "If you reach the limit",
  "Tus clientes te siguen escribiendo. Los mensajes se renuevan a la medianoche y los contactos, el primer día del mes, hora de Colombia.":
    "Your customers can keep writing to you. Messages reset at midnight and contacts on the first day of the month, Colombian time.",
  "Antes de verificarte": "Before you're verified",
  "En cualquier plan puedes enviar hasta 20 mensajes por hora mientras revisamos tu organización.":
    "On any plan you can send up to 20 messages per hour while we review your organization.",
  "Cuéntanos de tu empresa": "Tell us about your company",
  "Con estos datos te escribimos para acordar el plan.":
    "We'll use these details to write to you and agree on the plan.",
  "Recibimos tus datos. Te escribiremos al correo que nos dejaste.":
    "We got your details. We'll write to the email you left us.",
  Empresa: "Company",
  "Tu nombre": "Your name",
  "Teléfono (opcional)": "Phone (optional)",
  "Sitio web (opcional)": "Website (optional)",
  "¿Qué necesitas? (opcional)": "What do you need? (optional)",
  "Por ejemplo, cuántos clientes atiendes al mes y cuántos mensajes envías.":
    "For example, how many customers you serve per month and how many messages you send.",
  "Enviar datos": "Send details",
  "ONG": "NGO",
  "Fundación": "Foundation",
  "Cooperativa": "Cooperative",
  "Empresa social o B": "Social enterprise or B Corp",
  "Institución educativa": "Educational institution",
  "Otra": "Other",
  "¿Tu organización transforma su comunidad?": "Does your organization transform its community?",
  "Si eres una ONG o una organización que genera un impacto social relevante, te ofrecemos planes sin costo o con descuentos significativos.": "If you're an NGO or an organization with a meaningful social impact, we offer free plans or significant discounts.",
  "Solicitar plan de impacto social": "Apply for a social impact plan",
  "Somos una ONG u organización de impacto social": "We're an NGO or social impact organization",
  "Tipo de organización": "Type of organization",
  "Elige uno": "Choose one",
  "Registro o NIT (opcional)": "Registration or tax ID (optional)",
  "¿Qué impacto generan?": "What impact do you make?",
  "A quiénes atienden, dónde y cuántas personas se benefician.": "Whom you serve, where, and how many people benefit.",
  // app/page.tsx (industries)
  "Industrias y casos de uso":
    "Industries and use cases",
  "{0} Lo que tu organización puede resolver por mensaje.":
    "{0} What your organization can sort out by message.",
  "Algunas formas de usar {0}, según a qué se dedique tu organización.":
    "Some ways to use {0}, depending on what your organization does.",
  "Salud":
    "Health",
  "Clínicas, consultorios y laboratorios":
    "Clinics, practices and laboratories",
  "Confirmar y recordar citas":
    "Confirm appointments and send reminders",
  "Enviar resultados y órdenes en PDF":
    "Send results and prescriptions as PDFs",
  "Resolver dudas después de la consulta":
    "Answer questions after the visit",
  "Veterinarias":
    "Veterinary care",
  "Clínicas veterinarias y tiendas de mascotas":
    "Vet clinics and pet shops",
  "Avisar que la mascota ya está lista":
    "Let owners know their pet is ready",
  "Recordar vacunas y desparasitaciones":
    "Remind owners of vaccines and deworming",
  "Mandar fotos durante una hospitalización":
    "Send photos during a hospital stay",
  "Educación":
    "Education",
  "Colegios, universidades y academias":
    "Schools, universities and academies",
  "Circulares y permisos en PDF":
    "Notices and permission slips as PDFs",
  "Avisos a todo un curso con una lista de difusión":
    "Notices to a whole class with a broadcast list",
  "Inscripciones y pagos de matrícula":
    "Enrollment and tuition payments",
  "Banca y seguros":
    "Banking and insurance",
  "Bancos, cooperativas y aseguradoras":
    "Banks, credit unions and insurers",
  "Avisos de pago y de vencimiento":
    "Payment and due-date notices",
  "Solicitudes y reclamaciones con documentos":
    "Requests and claims with documents",
  "Que el cliente reconozca a su banco verdadero por el sello":
    "Customers recognize their real bank by the seal",
  "Comercio":
    "Retail",
  "Tiendas físicas y en línea":
    "Physical and online stores",
  "Confirmar pedidos desde tu tienda con la API":
    "Confirm orders from your store with the API",
  "Avisar el envío y la entrega":
    "Shipping and delivery updates",
  "Cambios y devoluciones con fotos":
    "Exchanges and returns with photos",
  "Logística y domicilios":
    "Logistics and delivery",
  "Transportadoras, mensajería y restaurantes":
    "Carriers, couriers and restaurants",
  "Avisar que el pedido va en camino":
    "Let customers know the order is on its way",
  "Pedir o compartir la ubicación de entrega":
    "Ask for or share the delivery location",
  "Confirmar la entrega con una foto":
    "Confirm delivery with a photo",
  "Inmobiliario":
    "Real estate",
  "Inmobiliarias y administraciones de edificios":
    "Real estate agencies and building management",
  "Fotos y videos de los inmuebles":
    "Photos and videos of properties",
  "Agendar visitas":
    "Schedule viewings",
  "Avisos a los residentes y cobro de la administración":
    "Notices to residents and building fee collection",
  "Turismo y hotelería":
    "Tourism and hospitality",
  "Hoteles, agencias de viaje y restaurantes":
    "Hotels, travel agencies and restaurants",
  "Confirmar reservas":
    "Confirm bookings",
  "Indicaciones y ubicación para llegar":
    "Directions and location to get there",
  "Atender a los huéspedes durante su estadía":
    "Look after guests during their stay",
  "Gobierno y servicios públicos":
    "Government and utilities",
  "Alcaldías, entidades y empresas de servicios":
    "City halls, agencies and utility companies",
  "Avisos de cortes y mantenimientos":
    "Outage and maintenance notices",
  "Trámites con documentos adjuntos":
    "Paperwork with attached documents",
  "Encuestas de satisfacción":
    "Satisfaction surveys",
  "ONG y fundaciones":
    "Nonprofits and foundations",
  "Organizaciones sociales y comunitarias":
    "Social and community organizations",
  "Avisos a voluntarios y beneficiarios":
    "Notices to volunteers and beneficiaries",
  "Convocatorias con encuestas":
    "Calls for participation with polls",
  "El seguimiento de cada persona en su propia conversación":
    "Follow-up with each person in their own conversation",
  "Belleza y bienestar":
    "Beauty and wellness",
  "Peluquerías, spas y gimnasios":
    "Hair salons, spas and gyms",
  "Reservas y recordatorios":
    "Bookings and reminders",
  "Promociones para quienes ya son clientes":
    "Promotions for existing customers",
  "Respuestas rápidas a las preguntas de siempre":
    "Quick replies to the usual questions",
  "Servicios profesionales":
    "Professional services",
  "Abogados, contadores y consultores":
    "Lawyers, accountants and consultants",
  "Pedir y recibir documentos":
    "Request and receive documents",
  "Notas internas que el cliente no ve":
    "Internal notes the customer doesn't see",
  "Mensajes programados para las fechas de vencimiento":
    "Scheduled messages for due dates",
  // components/SiteFooter.tsx (comparisons)
  "Industrias":
    "Industries",
  "Comparaciones":
    "Comparisons",
  "{0} o {1}":
    "{0} vs. {1}",
  // app/compare/[app]/page.tsx
  "Comparación":
    "Comparison",
  "Lo que cambia":
    "What's different",
  "Te conviene {0} si…":
    "{0} is right for you if…",
  "Pruébalo con tus clientes":
    "Try it with your customers",
  "El plan gratis incluye {0} contactos al mes, la API y el MCP.":
    "The free plan includes {0} contacts a month, the API and MCP.",
  "Otras comparaciones":
    "Other comparisons",
  "Lo que decimos de cada aplicación sale de su información pública a diciembre de 2026 y puede cambiar. Sus nombres y marcas son de sus dueños, que no tienen relación con {0}.":
    "What we say about each app comes from its public information as of December 2026 and may change. Their names and trademarks belong to their owners, who have no relationship with {0}.",
  // lib/comparisons.ts
  "Conversaciones entre organizaciones y sus clientes.":
    "Conversations between organizations and their customers.",
  "Con un código a su teléfono, desde el navegador o la app Android. No tiene que instalar nada.":
    "With a code sent to their phone, from the browser or the Android app. They don't have to install anything.",
  "Todo el equipo, con permisos por cuenta y sin compartir un teléfono.":
    "Your whole team, with permissions per account and no shared phone.",
  "Una persona de nuestro equipo revisa cada organización antes de darle el sello.":
    "A person on our team reviews each organization before giving it the seal.",
  "Con el teléfono o el correo del cliente. Si nunca ha entrado, le avisamos que tiene un mensaje.":
    "With the customer's phone or email. If they've never signed in, we let them know they have a message.",
  "API, webhooks y MCP en todos los planes, también en el gratis.":
    "API, webhooks and MCP on every plan, including the free one.",
  "Gratis hasta {0} contactos al mes; los planes pagos crecen con tus contactos.":
    "Free up to {0} contacts a month; paid plans grow with your contacts.",
  "Para qué está hecho":
    "What it's made for",
  "Cómo entra tu cliente":
    "How your customer gets in",
  "Quién atiende":
    "Who replies",
  "Cómo sabe tu cliente que eres tú":
    "How your customer knows it's you",
  "Escribir primero":
    "Writing first",
  "Conectar tus sistemas":
    "Connecting your systems",
  "Precio":
    "Price",
  "Varias personas atienden y cada área tiene su propia cuenta.":
    "Several people reply and each area has its own account.",
  "Quieres que tus clientes distingan tu cuenta verificada de una que se hace pasar por ti.":
    "You want your customers to tell your verified account from one pretending to be you.",
  "Quieres escribirle primero a un cliente con solo su teléfono o su correo.":
    "You want to write first to a customer with just their phone or email.",
  "Quieres conectar tus sistemas y tu IA con la API y el MCP desde el plan gratis.":
    "You want to connect your systems and your AI with the API and MCP from the free plan.",
  "Tus clientes son personas que no van a crear una cuenta de trabajo.":
    "Your customers are people who won't create a work account.",
  "Quieres pagar por los clientes que atiendes, no por cada persona del equipo.":
    "You want to pay for the customers you serve, not for each person on your team.",
  "Meta Verified muestra una insignia a las empresas que pagan la suscripción y confirman su identidad.":
    "Meta Verified shows a badge for businesses that pay for the subscription and confirm their identity.",
  "Está pensado para equipos que ya se conocen, no para atender al público.":
    "It's made for teams that already know each other, not for serving the public.",
  "WhatsApp es donde ya están casi todos tus clientes. Mensaju es para cuando atiendes en equipo y quieres que sepan que de verdad eres tú.":
    "WhatsApp is where almost all your customers already are. Mensaju is for when you serve them as a team and want them to know it's really you.",
  "Chats personales y de grupo; WhatsApp Business agrega un perfil de empresa.":
    "Personal and group chats; WhatsApp Business adds a business profile.",
  "Necesita la app de WhatsApp y una cuenta con su número.":
    "They need the WhatsApp app and an account with their number.",
  "La app Business comparte un número entre pocos dispositivos; para más personas hace falta la API y un proveedor.":
    "The Business app shares one number across a few devices; for more people you need the API and a provider.",
  "Con la API, pasadas 24 horas desde el último mensaje del cliente, solo con plantillas aprobadas por Meta.":
    "With the API, once 24 hours have passed since the customer's last message, only with templates approved by Meta.",
  "La API de WhatsApp Business se contrata con Meta o con un proveedor.":
    "The WhatsApp Business API is contracted through Meta or a provider.",
  "La app es gratis; con la API se paga cada mensaje de plantilla, según el país.":
    "The app is free; with the API you pay for each template message, depending on the country.",
  "Necesitas llegar a personas que no van a usar otra aplicación.":
    "You need to reach people who won't use another app.",
  "Atiendes tú solo y te basta con un celular.":
    "You reply on your own and a phone is enough.",
  "Quieres escribir primero sin plantillas aprobadas ni pagar cada mensaje.":
    "You want to write first without approved templates or paying per message.",
  "Telegram es muy bueno para grupos, canales y bots. Mensaju está hecho para que un equipo atienda a sus clientes, uno a uno.":
    "Telegram is great for groups, channels and bots. Mensaju is made for a team to serve its customers, one by one.",
  "Chats personales, grupos grandes, canales y bots.":
    "Personal chats, large groups, channels and bots.",
  "Necesita la app o la web de Telegram y una cuenta.":
    "They need the Telegram app or website and an account.",
  "Cada chat es de una persona; atender en equipo pide bots o herramientas de terceros.":
    "Each chat belongs to one person; serving as a team takes bots or third-party tools.",
  "Marca como verificadas algunas cuentas, canales y bots conocidos.":
    "It marks some well-known accounts, channels and bots as verified.",
  "Un bot solo puede escribirle a quien le escribió antes.":
    "A bot can only write to someone who wrote to it first.",
  "La API de bots es gratis y muy completa.":
    "The bot API is free and very complete.",
  "Gratis; las funciones para negocios vienen con Telegram Premium.":
    "Free; business features come with Telegram Premium.",
  "Quieres un canal para publicar a mucha gente a la vez.":
    "You want a channel to post to many people at once.",
  "Tu comunidad ya conversa en grupos de Telegram.":
    "Your community already talks in Telegram groups.",
  "Slack es para que tu equipo hable por dentro. Mensaju es para que hable con sus clientes.":
    "Slack is for your team to talk internally. Mensaju is for it to talk with its customers.",
  "Comunicación interna por canales, y con otras empresas con Slack Connect.":
    "Internal communication in channels, and with other companies through Slack Connect.",
  "Necesita una cuenta en tu espacio de trabajo o aceptar una invitación.":
    "They need an account in your workspace or to accept an invitation.",
  "Cada persona es un usuario del espacio de trabajo.":
    "Each person is a workspace user.",
  "Solo con quien ya está en tu espacio de trabajo o aceptó una invitación.":
    "Only with people already in your workspace or who accepted an invitation.",
  "API y apps para automatizar dentro del espacio de trabajo.":
    "An API and apps to automate inside the workspace.",
  "Un plan gratis limitado; los planes pagos se cobran por usuario.":
    "A limited free plan; paid plans are charged per user.",
  "Buscas ordenar las conversaciones internas de tu equipo.":
    "You want to organize your team's internal conversations.",
  "Trabajas a diario con otras empresas que ya usan Slack.":
    "You work every day with other companies that already use Slack.",
  "Microsoft Teams reúne el chat, las reuniones y los archivos de tu organización. Mensaju lleva las conversaciones con tus clientes.":
    "Microsoft Teams brings together your organization's chat, meetings and files. Mensaju carries the conversations with your customers.",
  "Chat, reuniones y archivos de una organización, dentro de Microsoft 365.":
    "An organization's chat, meetings and files, inside Microsoft 365.",
  "Necesita una cuenta de Microsoft; los invitados entran si la organización lo permite.":
    "They need a Microsoft account; guests get in if the organization allows it.",
  "Cada persona es un usuario con su licencia.":
    "Each person is a user with their own license.",
  "Con personas de otras organizaciones, si sus administradores lo permiten.":
    "With people from other organizations, if their administrators allow it.",
  "Microsoft Graph y bots, dentro de Microsoft 365.":
    "Microsoft Graph and bots, inside Microsoft 365.",
  "Viene con los planes de Microsoft 365, por usuario; hay una versión gratis limitada.":
    "It comes with Microsoft 365 plans, per user; there's a limited free version.",
  "Tu organización ya trabaja en Microsoft 365.":
    "Your organization already works in Microsoft 365.",
  "Necesitas reuniones y archivos compartidos con tu equipo.":
    "You need meetings and shared files with your team.",
  "Signal pone la privacidad por encima de todo y es ideal entre personas. Mensaju está hecho para organizaciones que atienden a sus clientes en equipo.":
    "Signal puts privacy above everything and is ideal between people. Mensaju is made for organizations that serve their customers as a team.",
  "Conversaciones privadas entre personas y grupos.":
    "Private conversations between people and groups.",
  "Necesita la app de Signal y un número de teléfono.":
    "They need the Signal app and a phone number.",
  "Una cuenta por persona; no tiene herramientas para atender en equipo.":
    "One account per person; it has no tools for serving as a team.",
  "Los números de seguridad confirman que hablas con el mismo dispositivo, no quién es una empresa.":
    "Safety numbers confirm you're talking to the same device, not who a business is.",
  "Los mensajes se guardan para que el equipo de la organización vea el historial; no tienen cifrado de extremo a extremo.":
    "Messages are stored so the organization's team can see the history; they aren't end-to-end encrypted.",
  "Todo va cifrado de extremo a extremo; ni Signal puede leer los mensajes.":
    "Everything is end-to-end encrypted; not even Signal can read the messages.",
  "No tiene una API oficial para empresas.":
    "It has no official API for businesses.",
  "Gratis, sostenido con donaciones.":
    "Free, funded by donations.",
  "Lo que más te importa es el cifrado de extremo a extremo.":
    "End-to-end encryption is what matters most to you.",
  "Hablas con amigos, familia o un grupo pequeño.":
    "You talk with friends, family or a small group.",
  "Messenger conecta tu página de Facebook con quienes te siguen. Mensaju no depende de una red social: tu cliente entra con su teléfono.":
    "Messenger connects your Facebook page with your followers. Mensaju doesn't depend on a social network: your customer gets in with their phone.",
  "Chats de Facebook y de las páginas de empresas.":
    "Facebook chats and chats with business pages.",
  "Necesita una cuenta de Facebook o de Messenger.":
    "They need a Facebook or Messenger account.",
  "Quienes tienen acceso a la página responden desde las herramientas de Meta.":
    "People with access to the page reply from Meta's tools.",
  "Una página responde a quien le escribió; pasadas 24 horas, solo en los casos que Meta permite.":
    "A page replies to whoever wrote to it; after 24 hours, only in the cases Meta allows.",
  "La plataforma de Messenger permite bots y automatizaciones.":
    "The Messenger platform allows bots and automations.",
  "Gratis para responder; se pagan los anuncios que abren una conversación.":
    "Free to reply; you pay for ads that open a conversation.",
  "Tus clientes te encuentran por Facebook o Instagram.":
    "Your customers find you through Facebook or Instagram.",
  "Vendes con anuncios que abren una conversación.":
    "You sell with ads that open a conversation.",
  "El SMS llega a cualquier teléfono, pero casi nadie lo responde y cualquiera puede hacerse pasar por ti. En Mensaju tus clientes te responden y ven tu sello.":
    "SMS reaches any phone, but hardly anyone replies and anyone can pretend to be you. On Mensaju your customers reply and see your seal.",
  "Avisos cortos de texto a cualquier teléfono.":
    "Short text notices to any phone.",
  "No tiene que hacer nada: llega a cualquier celular.":
    "Nothing to do: it reaches any phone.",
  "Las respuestas, si las hay, llegan a un número o a una plataforma aparte.":
    "Replies, if any, arrive at a number or a separate platform.",
  "El nombre del remitente se puede falsificar, y así llegan muchas estafas.":
    "The sender's name can be faked, which is how many scams arrive.",
  "A cualquier número.":
    "To any number.",
  "Lo envían proveedores, cada uno con su propia API.":
    "Providers send it, each with its own API.",
  "Se paga cada mensaje, según el país y el operador.":
    "You pay for each message, depending on the country and carrier.",
  "Necesitas llegar a teléfonos sin internet.":
    "You need to reach phones without internet.",
  "Solo mandas un aviso corto que no espera respuesta.":
    "You only send a short notice that expects no reply.",
  "Quieres que te respondan con texto, fotos, documentos o notas de voz.":
    "You want replies with text, photos, documents or voice notes.",
  "Quieres pagar por los clientes que atiendes, no por cada mensaje.":
    "You want to pay for the customers you serve, not for each message.",
  // app/pricing/page.tsx

  // components/LegalNotice.tsx, components/LegalPage.tsx, components/SiteFooter.tsx
  "Al continuar aceptas los {0} y la {1}.": "By continuing you accept the {0} and the {1}.",
  "Términos y condiciones": "Terms and conditions",
  "Política de datos": "Data policy",


  Legal: "Legal",
  Contacto: "Contact",
  // lib/legal.ts



















































































  "Te escribe a ti": "Writes to you",
  "Para ver aquí lo que te escriben las organizaciones, {0}.": "To see here what organizations write to you, {0}.",
  "confirma tu teléfono": "confirm your phone",
  "Te escribieron a tu correo. Para ver esos mensajes aquí, {0}.":
    "Someone wrote to your email. To see those messages here, {0}.",
  // Broadcast lists (app/conversations/broadcasts, components/MemberPicker.tsx)
  "Alguna de esas personas ya no tiene conversación con esta cuenta. Recarga la lista.":
    "One of those people no longer has a conversation with this account. Reload the list.",
  "Esta cuenta ya tiene {0} listas. Elimina alguna para crear otra.":
    "This account already has {0} lists. Delete one to create another.",
  "La lista está vacía. Agrega personas antes de enviar.":
    "The list is empty. Add people before sending.",
  "Difusión": "Broadcast",
  "Listas de difusión": "Broadcast lists",
  "Lista de difusión": "Broadcast list",
  "Necesitas permiso para enviar mensajes en alguna cuenta.":
    "You need permission to send messages on an account.",
  "Quienes están en la lista no se ven entre sí: reciben el mensaje como cualquier otro y te responden en su conversación.":
    "People on the list don't see each other: they get the message like any other and reply in their own conversation.",
  "Aún no tienes listas de difusión.": "You don't have any broadcast lists yet.",
  "{0} personas · {1}": "{0} people · {1}",
  "{0} personas": "{0} people",
  "Nueva lista": "New list",
  "No pudimos crear la lista. Inténtalo de nuevo.":
    "We couldn't create the list. Please try again.",
  "Nombre de la lista": "List name",
  "Solo lo ve tu equipo.": "Only your team sees it.",
  "Crear lista": "Create list",
  "Volver a las listas": "Back to the lists",
  "Todas las listas": "All lists",
  "Sin enviar:": "Not sent:",
  "Enviar otra vez": "Send again",
  "Mensaje para todos": "Message for everyone",
  "Cada persona lo recibe en su propio chat y cuenta como un mensaje de tu plan.":
    "Each person gets it in their own chat, and it counts as one message of your plan.",
  "Llegó a {0} de {1} personas. {2}": "It reached {0} of {1} people. {2}",
  "Puedes enviarlo otra vez: nadie lo recibirá dos veces.":
    "You can send it again: nobody will get it twice.",
  "Enviado a {0} personas.": "Sent to {0} people.",
  "Enviar a la lista": "Send to the list",
  "No pudimos enviar el mensaje. Inténtalo de nuevo.":
    "We couldn't send the message. Please try again.",
  "Editar lista": "Edit list",
  Guardar: "Save",
  "Eliminar lista": "Delete list",
  "La lista está vacía. Edítala para agregar personas.":
    "The list is empty. Edit it to add people.",
  "¿Eliminar esta lista? Los mensajes ya enviados se quedan en cada conversación.":
    "Delete this list? Messages already sent stay in each conversation.",
  "Buscar clientes": "Search customers",
  "{0} de {1} personas": "{0} of {1} people",
  "La lista está completa. Quita a alguien para agregar a otra persona.":
    "The list is full. Remove someone to add another person.",
  "Solo puedes agregar a quienes ya tienen una conversación con esta cuenta.":
    "You can only add people who already have a conversation with this account.",
  "Encontramos 1 persona en «{0}».":
    "We found 1 person in “{0}”.",
  "Encontramos 1 persona en lo que pegaste.":
    "We found 1 person in what you pasted.",
  "1 fila no tiene celular, correo ni documento y no se usará.":
    "1 row has no mobile number, email or ID and won't be used.",
  "Listo: agregamos 1 persona a la lista.":
    "Done: we added 1 person to the list.",
  "1 ya estaba en la lista.":
    "1 was already in the list.",
  "1 persona aún no tiene una conversación con esta cuenta":
    "1 person doesn't have a conversation with this account yet",
  "Quitar a todos":
    "Remove everyone",
  "Agregar muchas personas desde Excel o CSV":
    "Add many people from Excel or CSV",
  "Busca por nombre, teléfono o mensaje":
    "Search by name, phone or message",
  "Marcar a los {0} que aparecen":
    "Select the {0} shown",
  "Agregar desde Excel o CSV":
    "Add from Excel or CSV",
  "Cada fila es una persona, con su celular, su correo o su número de documento. Las columnas pueden estar en cualquier orden y no hace falta preparar nada.":
    "Each row is one person, with their mobile number, email or ID number. Columns can be in any order and there's nothing to prepare.",
  "Ese formato no lo podemos leer. En Excel, usa «Guardar como» y elige «Libro de Excel (.xlsx)» o «CSV». También puedes copiar las filas y pegarlas abajo.":
    "We can't read that format. In Excel, use “Save as” and choose “Excel Workbook (.xlsx)” or “CSV”. You can also copy the rows and paste them below.",
  "Elige un archivo de Excel (.xlsx) o CSV.":
    "Choose an Excel (.xlsx) or CSV file.",
  "No pudimos leer ese archivo. Prueba copiando las filas y pegándolas abajo.":
    "We couldn't read that file. Try copying the rows and pasting them below.",
  "No pudimos buscar a esas personas. Inténtalo de nuevo.":
    "We couldn't look those people up. Please try again.",
  "Elige tu archivo":
    "Choose your file",
  "o arrástralo hasta aquí. Excel (.xlsx) o CSV.":
    "or drag it here. Excel (.xlsx) or CSV.",
  "O copia las filas en Excel y pégalas aquí":
    "Or copy the rows in Excel and paste them here",
  "Por ejemplo:\nAna Pérez  300 123 4567\nluis@correo.com":
    "For example:\nAna Pérez  300 123 4567\nluis@mail.com",
  "País de los celulares que no tienen indicativo":
    "Country of mobile numbers without a country code",
  "Los números de tu lista son":
    "The numbers in your list are",
  "Celulares":
    "Mobile numbers",
  "Números de documento (cédula)":
    "ID numbers",
  "Encontramos {0} personas en «{1}».":
    "We found {0} people in “{1}”.",
  "Encontramos {0} personas en lo que pegaste.":
    "We found {0} people in what you pasted.",
  "{0} filas no tienen celular, correo ni documento y no se usarán.":
    "{0} rows have no mobile number, email or ID and won't be used.",
  "Solo se usarán las primeras {0}: es lo máximo que puede tener una lista.":
    "Only the first {0} will be used: that's the most a list can hold.",
  "y {0} más":
    "and {0} more",
  "Agregar a la lista":
    "Add to the list",
  "Listo: agregamos {0} personas a la lista.":
    "Done: we added {0} people to the list.",
  "No se agregó a nadie nuevo.":
    "Nobody new was added.",
  "{0} ya estaban en la lista.":
    "{0} were already in the list.",
  "{0} personas no cupieron: tu plan permite {1} por lista.":
    "{0} people didn't fit: your plan allows {1} per list.",
  "{0} personas aún no tienen una conversación con esta cuenta":
    "{0} people don't have a conversation with this account yet",
  "Solo puedes agregar a quienes ya te han escrito o a quienes ya les escribiste. Envíales un primer mensaje y luego vuelve a cargar la lista.":
    "You can only add people who have written to you or whom you've written to. Send them a first message, then load the list again.",
  // Message requests, blocks, reports, webhooks and a customer's own data
  "Con medidas":
    "Action taken",
  "Descartados":
    "Dismissed",
  "Mensajes que no pidió (spam)":
    "Messages they didn't ask for (spam)",
  "Mensajes que no pedí (spam)":
    "Messages I didn't ask for (spam)",
  "Fraude o engaño":
    "Fraud or scam",
  "Contenido ofensivo o amenazas":
    "Offensive content or threats",
  "Otro motivo":
    "Another reason",
  "No pudimos cargar los reportes. Recarga la página.":
    "We couldn't load the reports. Reload the page.",
  "Reportes":
    "Reports",
  "Lo que las personas reportaron de las cuentas que les escriben. Para suspender una cuenta, ábrela y suspéndela desde su página.":
    "What people reported about the accounts that write to them. To suspend an account, open it and suspend it from its page.",
  "No hay reportes por revisar.":
    "There are no reports to review.",
  "No hay reportes con este estado.":
    "There are no reports with this status.",
  "Cuenta eliminada":
    "Deleted account",
  "{0} reportes abiertos de esta cuenta":
    "{0} open reports of this account",
  "Reportada el {0}":
    "Reported on {0}",
  "Últimos mensajes":
    "Latest messages",
  "La cuenta":
    "The account",
  "La persona":
    "The person",
  "Descartar":
    "Dismiss",
  "Marcar como atendido":
    "Mark as handled",
  "No pudimos preparar tus datos. Inténtalo de nuevo.":
    "We couldn't prepare your data. Try again.",
  "No pudimos borrar tus datos. Inténtalo de nuevo.":
    "We couldn't delete your data. Try again.",
  "Volver a mis mensajes":
    "Back to my messages",
  "Tu cuenta":
    "Your account",
  "Cuentas bloqueadas":
    "Blocked accounts",
  "No pueden escribirte. Si desbloqueas una, vuelve a aparecer en tus mensajes.":
    "They can't write to you. If you unblock one, it shows up in your messages again.",
  "No has bloqueado ninguna cuenta.":
    "You haven't blocked any account.",
  "Desbloquear":
    "Unblock",
  "Descarga tus datos":
    "Download your data",
  "Un archivo con tus teléfonos y correos, tus conversaciones y tus reportes. Los enlaces a tus archivos funcionan durante unas horas.":
    "A file with your phone numbers and emails, your conversations and your reports. The links to your files work for a few hours.",
  "Borra tus datos":
    "Delete your data",
  "Borramos tus teléfonos y correos, tus conversaciones con todas las cuentas y sus archivos, también para esas cuentas. No se puede deshacer.":
    "We delete your phone numbers and emails, and your conversations with every account and their files, for those accounts too. It can't be undone.",
  "Los reportes que hiciste se quedan, sin tus datos. Si una cuenta vuelve a escribirte, te llegará como una solicitud nueva.":
    "The reports you made stay, without your data. If an account writes to you again, it will arrive as a new request.",
  "Entiendo que esto borra todos mis mensajes":
    "I understand this deletes all my messages",
  "Borrando…":
    "Deleting…",
  "Borrar mis datos":
    "Delete my data",
  "Mensaje nuevo, del cliente o del equipo":
    "New message, from the customer or the team",
  "Mensaje editado o eliminado":
    "Message edited or deleted",
  "El cliente leyó los mensajes":
    "The customer read the messages",
  "El cliente aceptó la solicitud":
    "The customer accepted the request",
  "El cliente bloqueó la cuenta":
    "The customer blocked the account",
  "El cliente desbloqueó la cuenta":
    "The customer unblocked the account",
  "Eventos":
    "Events",
  "Webhooks":
    "Webhooks",
  "Mensaju avisa a tu servidor, con un POST firmado, de lo que pasa en las conversaciones de esta cuenta: así no tienes que preguntar cada rato si hay mensajes nuevos.":
    "Mensaju tells your server, with a signed POST, what happens in this account's conversations, so you don't have to keep asking whether there are new messages.",
  "Copia ahora el secreto. Con él compruebas que cada aviso viene de Mensaju; no lo volveremos a mostrar.":
    "Copy the secret now. It lets you check that each notice comes from Mensaju; we won't show it again.",
  "Copiar secreto":
    "Copy secret",
  "Ya lo guardé":
    "I've saved it",
  "Activo":
    "Active",
  "Apagado por fallos":
    "Turned off after failures",
  "Apagado":
    "Off",
  "Última entrega: {0}":
    "Last delivery: {0}",
  "Último fallo: {0}":
    "Last failure: {0}",
  "Todavía no ha recibido nada.":
    "It hasn't received anything yet.",
  "Eventos guardados.":
    "Events saved.",
  "Tu servidor no aceptó la prueba: {0}":
    "Your server didn't accept the test: {0}",
  "Tu servidor recibió la prueba.":
    "Your server received the test.",
  "Enviar una prueba":
    "Send a test",
  "Ocultar entregas":
    "Hide deliveries",
  "Ver entregas":
    "See deliveries",
  "Webhook apagado.":
    "Webhook turned off.",
  "Webhook encendido.":
    "Webhook turned on.",
  "Apagar":
    "Turn off",
  "Encender":
    "Turn on",
  "¿Eliminar el webhook de {0}? Tu servidor dejará de recibir avisos.":
    "Delete the webhook for {0}? Your server will stop receiving notices.",
  "Webhook eliminado.":
    "Webhook deleted.",
  "No hay entregas en los últimos 7 días.":
    "There are no deliveries in the last 7 days.",
  "Cuándo":
    "When",
  "Evento":
    "Event",
  "Respuesta":
    "Response",
  "Agregar un webhook":
    "Add a webhook",
  "Dirección de tu servidor":
    "Your server's address",
  "Con https. Debe responder 2xx en menos de 10 segundos; si no, lo intentamos de nuevo varias veces.":
    "With https. It must answer 2xx within 10 seconds; otherwise we try again several times.",
  "Agregar webhook":
    "Add webhook",
  "Esta persona bloqueó la cuenta":
    "This person blocked the account",
  "Aún no acepta tus mensajes":
    "Hasn't accepted your messages yet",
  "Bloqueada":
    "Blocked",
  "Sin aceptar":
    "Not accepted",
  "Solicitudes":
    "Requests",
  "Cuentas que te escribieron por primera vez. Si respondes, aceptas sus mensajes.":
    "Accounts that wrote to you for the first time. If you reply, you accept their messages.",
  "Chats":
    "Chats",
  "Por documento la persona no recibe ningún aviso, y todavía no hay forma de que confirme que es suyo, así que no podrá ver el mensaje. Si tienes su teléfono o correo, escríbele por ahí.":
    "By ID number the person gets no notice, and there's no way yet for them to confirm it's theirs, so they won't be able to see the message. If you have their phone or email, write to them there.",
  "Si es la primera vez que le escribes, le llega como solicitud: hasta que responda o la acepte puedes enviarle {0} mensajes.":
    "If it's the first time you write to them, it arrives as a request: until they reply or accept it you can send them {0} messages.",
  "No pudimos enviar el reporte. Inténtalo de nuevo.":
    "We couldn't send the report. Try again.",
  "Reportar a {0}":
    "Report {0}",
  "El equipo de Mensaju verá tu reporte y los últimos mensajes de esta conversación. La cuenta no sabrá que la reportaste.":
    "Mensaju's team will see your report and the latest messages of this conversation. The account won't know you reported it.",
  "¿Qué pasó?":
    "What happened?",
  "Cuéntanos más (opcional)":
    "Tell us more (optional)",
  "Bloquear también a esta cuenta":
    "Also block this account",
  "Reportar":
    "Report",
  "Esta cuenta":
    "This account",
  "Cuenta bloqueada":
    "Blocked account",
  "Solicitud de mensaje":
    "Message request",
  "Bloqueaste a {0}. No puede escribirte y tú no puedes escribirle.":
    "You blocked {0}. It can't write to you and you can't write to it.",
  "{0} te escribió por primera vez. Si respondes o aceptas, podrá seguir escribiéndote; mientras tanto no sabe si leíste sus mensajes.":
    "{0} wrote to you for the first time. If you reply or accept, it can keep writing to you; until then it doesn't know whether you read its messages.",
  "Aceptar":
    "Accept",
  "Bloquear":
    "Block",
  "Esta persona bloqueó la cuenta. No puedes escribirle mientras no te desbloquee.":
    "This person blocked the account. You can't write to them unless they unblock you.",
  "Esta persona aún no acepta tus mensajes. Hasta que responda o acepte, puedes enviarle {0} en total y no verás si los leyó.":
    "This person hasn't accepted your messages yet. Until they reply or accept, you can send them {0} in total and you won't see whether they read them.",
  "Bloqueaste esta cuenta. Desbloquéala para escribirle.":
    "You blocked this account. Unblock it to write to it.",
  "Esta persona bloqueó la cuenta. No puedes escribirle.":
    "This person blocked the account. You can't write to them.",
  "Esta persona ya recibió hoy solicitudes de {0} empresas. Podrás escribirle mañana.":
    "This person has already received requests from {0} companies today. You can write to them tomorrow.",


  "Esta persona aún no acepta tus mensajes. Podrás escribirle de nuevo cuando responda o acepte la solicitud.":
    "This person hasn't accepted your messages yet. You'll be able to write again when they reply or accept the request.",
  "La dirección debe empezar por https://.":
    "The address must start with https://.",
  "Esa dirección no es pública. Usa la de un servidor accesible desde internet.":
    "That address isn't public. Use one of a server reachable from the internet.",
  "Revisa la dirección: debe verse como https://miempresa.com/webhooks.":
    "Check the address: it should look like https://mycompany.com/webhooks.",
  "Esta cuenta ya tiene {0} webhooks. Elimina alguno para crear otro.":
    "This account already has {0} webhooks. Delete one to create another.",




  "El permiso incluye las 200 conversaciones más recientes. Cuando llegue {0}, renuévalo con {1} para poder escuchar esa conversación. Para escuchar solo una, envía {2} al pedirlo. Desde un servidor, lo más sencillo son los {3}.":
    "The permission covers the 200 most recent conversations. When {0} arrives, renew it with {1} to be able to listen to that conversation. To listen to just one, send {2} when asking for it. From a server, the simplest are {3}.",












  "Tu plan no permite tantas personas en una lista. Cambia de plan para agregar más.":
    "Your plan doesn't allow that many people in a list. Change plans to add more.",
  "Un mismo mensaje para muchas personas, cada una en su propio chat.":
    "One message for many people, each in their own chat.",
  "Listas de difusión de hasta {0} personas":
    "Broadcast lists of up to {0} people",
  "Personas por lista de difusión":
    "People per broadcast list",
  "Vacío, {0}.":
    "Empty, {0}.",
  "Enviar mensajes: responder, escribirle a un cliente, editar un mensaje recién enviado y usar las listas de difusión.":
    "Send messages: reply, write to a customer, edit a message just sent and use broadcast lists.",
  "Ver las listas de difusión de la cuenta y cuántas personas puede tener cada una según el plan.":
    "See the account's broadcast lists and how many people each can have under the plan.",
  "Ver quiénes están en una lista de difusión.":
    "See who is on a broadcast list.",
  "Agregar a una lista, por conversación, teléfono, correo o documento, personas que ya tienen una conversación con la cuenta.":
    "Add to a list, by conversation, phone, email or ID document, people who already have a conversation with the account.",
  "Quitar personas de una lista. Su conversación no cambia.":
    "Remove people from a list. Their conversation doesn't change.",
  "Enviar un mismo mensaje de texto a toda una lista. Cada persona lo recibe en su propia conversación y cuenta como un mensaje del plan.":
    "Send the same text message to a whole list. Each person gets it in their own conversation, and it counts as one message of the plan.",
  "Crear una lista de difusión, vacía o con personas.":
    "Create a broadcast list, empty or with people.",
  "Cambiarle el nombre a una lista.":
    "Rename a list.",
  "Eliminar una lista. Las conversaciones y lo ya enviado no cambian.":
    "Delete a list. The conversations and what was already sent don't change.",
  "Para ver, crear, cambiar, eliminar o enviarle a una lista, la clave necesita el permiso «Enviar mensajes».":
    "To see, create, change, delete or send to a list, the key needs the “Send messages” permission.",
  "Más opciones": "More options",
  "Bloquear a {0}": "Block {0}",
  "Desbloquear a {0}": "Unblock {0}",
  // app/login/page.tsx, the one inbox and the review
  "Para abrir esta conversación, {0}.": "To open this conversation, {0}.",
  "Con tu número de celular, con Google o con tu correo. Es la misma entrada para personas y organizaciones.": "With your mobile number, Google or your email. The same way in for people and organizations.",
  "Revisión de la plataforma": "Platform review",
  "¿Tienes una organización? {0}.": "Do you have an organization? {0}.",
  "Entra con Google o tu correo": "Sign in with Google or your email",

  "Abrir en el mapa":
    "Open in the map",
  "Adjuntar":
    "Attach",
  "Buscando dónde estás…":
    "Finding where you are…",
  "Correo (opcional)":
    "Email (optional)",
  "Dirección (opcional)":
    "Address (optional)",
  "Enviar contacto":
    "Send contact",
  "Enviar ubicación":
    "Send location",
  "Este navegador no puede saber dónde estás.":
    "This browser can't tell where you are.",
  "Fotos, videos y documentos":
    "Photos, videos and documents",
  "Guardar contacto":
    "Save contact",
  "No pudimos saber dónde estás. Revisa que el navegador tenga permiso para ver tu ubicación.":
    "We couldn't tell where you are. Check that the browser is allowed to see your location.",
  "Nombre del lugar (opcional)":
    "Name of the place (optional)",
  "Tu ubicación actual:":
    "Your current location:",
  "Ubicación":
    "Location",


  "Destacado":
    "Starred",
  "Destacar":
    "Star",
  "Info del chat":
    "Chat info",
  "Ir al mensaje":
    "Go to the message",
  "Marcada como no leída":
    "Marked as unread",
  "Marcar como leída":
    "Mark as read",
  "Marcar como no leída":
    "Mark as unread",
  "Marcar como no leído desde aquí":
    "Mark as unread from here",
  "Quitar destacado":
    "Unstar",
  "Ver en el chat":
    "See in the chat",
  "Ver más":
    "See more",
  "Multimedia":
    "Media",
  "Documentos":
    "Documents",
  "Enlaces":
    "Links",
  "Destacados":
    "Starred",
  "No hay fotos ni videos en esta conversación.":
    "There are no photos or videos in this conversation.",
  "No hay documentos en esta conversación.":
    "There are no documents in this conversation.",
  "No hay enlaces en esta conversación.":
    "There are no links in this conversation.",
  "Destaca un mensaje desde su menú para encontrarlo aquí.":
    "Star a message from its menu to find it here.",

  "últ. vez hoy a las {0}":
    "last seen today at {0}",
  "últ. vez ayer a las {0}":
    "last seen yesterday at {0}",
  "últ. vez el {0}":
    "last seen {0}",
  "Privacidad":
    "Privacy",
  "Mostrar cuándo estuve en línea por última vez":
    "Show when I was last online",
  "Las cuentas que te escriben ven «últ. vez».":
    "Accounts that write to you see “last seen”.",
  "Confirmaciones de lectura":
    "Read receipts",
  "Si las apagas, las cuentas verán tus mensajes como entregados aunque los hayas leído.":
    "If you turn them off, accounts will see your messages as delivered even if you read them.",

  "Administrar etiquetas":
    "Manage labels",
  "Agregar etiqueta":
    "Add label",
  "Agregar respuesta":
    "Add reply",
  "Amarillo":
    "Yellow",
  "Atajo":
    "Shortcut",
  "Azul":
    "Blue",
  "Color":
    "Color",
  "El equipo cambió las etiquetas de una conversación":
    "The team changed a conversation's labels",
  "Esta cuenta aún no tiene etiquetas.":
    "This account has no labels yet.",
  "Etiqueta agregada.":
    "Label added.",
  "Etiqueta eliminada.":
    "Label deleted.",
  "Etiqueta guardada.":
    "Label saved.",
  "Etiquetar":
    "Label",
  "Etiquetas":
    "Labels",
  "Filtrar por etiqueta":
    "Filter by label",
  "Gris":
    "Gray",
  "Morado":
    "Purple",
  "Naranja":
    "Orange",
  "No pudimos guardar las etiquetas. Inténtalo de nuevo.":
    "We couldn't save the labels. Try again.",
  "Nueva etiqueta":
    "New label",
  "Nueva respuesta":
    "New reply",
  "Nuevo nombre de la etiqueta":
    "New name for the label",
  "Ordena las conversaciones con etiquetas como «Pago pendiente» o «Nuevo cliente», y filtra la bandeja por ellas. El cliente nunca las ve.":
    "Sort conversations with labels such as “Payment due” or “New customer”, and filter the inbox by them. The customer never sees them.",
  "Renombrar":
    "Rename",
  "Respuesta agregada.":
    "Reply added.",
  "Respuesta eliminada.":
    "Reply deleted.",
  "Respuesta guardada.":
    "Reply saved.",
  "Respuestas rápidas":
    "Quick replies",
  "Rojo":
    "Red",
  "Rosado":
    "Pink",
  "Textos que el equipo escribe seguido. En una conversación, escribe / y el atajo para usarlos. Se pueden revisar antes de enviar.":
    "Texts your team writes often. In a conversation, type / and the shortcut to use one. You can review it before sending.",
  "Todas las etiquetas":
    "All labels",
  "Todavía no hay etiquetas.":
    "No labels yet.",
  "Todavía no hay respuestas rápidas.":
    "No quick replies yet.",
  "Verde":
    "Green",
  "{0} se cambia por el nombre que le diste al cliente y {1}, por el de esta cuenta.":
    "{0} becomes the name you gave the customer, and {1} this account's name.",
  "¿Eliminar la etiqueta {0}? Se quitará de todas las conversaciones.":
    "Delete the label {0}? It will be removed from every conversation.",
  "¿Eliminar la respuesta /{0}?":
    "Delete the reply /{0}?",
  "Ya hay una etiqueta con ese nombre.":
    "There is already a label with that name.",
  "Una cuenta puede tener hasta {0} etiquetas. Elimina alguna para crear otra.":
    "An account can have up to {0} labels. Delete one to create another.",
  "Esa etiqueta ya no existe. Recarga la página.":
    "That label no longer exists. Reload the page.",
  "Ya hay una respuesta rápida con ese atajo.":
    "There is already a quick reply with that shortcut.",
  "Una cuenta puede tener hasta {0} respuestas rápidas. Elimina alguna para crear otra.":
    "An account can have up to {0} quick replies. Delete one to create another.",

  "Cambiar las etiquetas de una conversación.":
    "Change a conversation's labels.",











  "Ver quién llegó por el enlace de la cuenta, con el mensaje y las UTM que traía.":
    "See who arrived through the account's link, with the message and UTMs it carried.",
  "Alguien abrió la conversación desde el enlace": "Someone opened the conversation from the link",
  Origen: "Source",
  "Mensaje prellenado": "Prefilled message",
  "No llegó por el enlace de la cuenta, o llegó antes de que se guardara.":
    "They didn't come through the account's link, or came before it was recorded.",
  "Ver las etiquetas de la cuenta.":
    "See the account's labels.",
  "Ver las respuestas rápidas del equipo, para responder con ellas.":
    "See the team's quick replies, to answer with them.",
  "Cada horario debe terminar después de empezar.":
    "Each time slot must end after it starts.",
  "Cerrado":
    "Closed",
  "Desde":
    "From",
  "Domingo":
    "Sunday",
  "En la zona horaria de la cuenta: {0}.":
    "In the account's time zone: {0}.",
  "Fuera del horario de atención, como mucho una vez cada 12 horas en cada conversación.":
    "Outside business hours, at most once every 12 hours in each conversation.",
  "Hasta":
    "To",
  "Horario de atención":
    "Business hours",
  "Jueves":
    "Thursday",
  "La cuenta responde sola cuando un cliente escribe. Estos mensajes no cuentan en el plan y el cliente los ve como de la cuenta.":
    "The account answers on its own when a customer writes. These messages don't count toward the plan and the customer sees them as from the account.",
  "Lunes":
    "Monday",
  "Martes":
    "Tuesday",
  "Mensaje automático":
    "Automatic message",
  "Mensaje de ausencia":
    "Away message",
  "Mensaje de bienvenida":
    "Greeting message",
  "Mensajes automáticos":
    "Automatic messages",
  "Mensajes automáticos guardados.":
    "Automatic messages saved.",
  "Miércoles":
    "Wednesday",
  "Otro horario":
    "Another time slot",
  "Para quien escribe por primera vez, o después de 14 días sin hablar.":
    "For whoever writes for the first time, or after 14 days without talking.",
  "Sin horario, el mensaje de ausencia sale siempre.":
    "With no hours, the away message always goes out.",
  "Sábado":
    "Saturday",
  "Viernes":
    "Friday",


  "Alguien votó en una encuesta":
    "Someone voted in a poll",
  "Botones (hasta 3)":
    "Buttons (up to 3)",
  "Botones o lista":
    "Buttons or list",
  "Crear encuesta":
    "Create poll",
  "Descripción (opcional)":
    "Description (optional)",
  "Descripción de la opción {0} (opcional)":
    "Description of option {0} (optional)",
  "Elige una":
    "Choose one",
  "Elige una o más":
    "Choose one or more",
  "Encuesta":
    "Poll",
  "Hasta {0} caracteres por opción.":
    "Up to {0} characters per option.",
  "Hay opciones repetidas.":
    "Some options are repeated.",
  "Lista (hasta 10)":
    "List (up to 10)",
  "Mensaje con opciones":
    "Message with options",
  "No pudimos guardar tu voto. Inténtalo de nuevo.":
    "We couldn't save your vote. Try again.",
  "Opciones":
    "Options",
  "Opción {0}":
    "Option {0}",
  "Permitir varias respuestas":
    "Allow several answers",
  "Pregunta":
    "Question",
  "Texto del botón que abre la lista":
    "Text of the button that opens the list",
  "Ver opciones":
    "See options",
  "Responder en una conversación, con hasta 3 botones si hace falta.":
    "Reply in a conversation, with up to 3 buttons if needed.",
  "Enviar una encuesta al cliente.":
    "Send the customer a poll.",







  "Esa opción ya no existe.":
    "That option no longer exists.",
  "En esta encuesta solo puedes elegir una opción.":
    "In this poll you can only choose one option.",
  "Las encuestas no se pueden reenviar.":
    "Polls can't be forwarded.",
  "Cuándo sale":
    "When it goes out",
  "De un minuto a 90 días desde ahora, en tu hora local. Cuenta en el plan cuando sale.":
    "From one minute to 90 days from now, in your local time. It counts toward the plan when it goes out.",
  "No pudimos cancelarlo. Inténtalo de nuevo.":
    "We couldn't cancel it. Try again.",
  "No pudimos programar el mensaje. Inténtalo de nuevo.":
    "We couldn't schedule the message. Try again.",
  "No salió ({0})":
    "Didn't go out ({0})",
  "Programar":
    "Schedule",
  "Programar mensaje":
    "Schedule message",
  "Sale el {0}":
    "Goes out {0}",
  "{0} no salieron":
    "{0} didn't go out",
  "{0} programados":
    "{0} scheduled",
  "Elige una hora entre un minuto y 90 días desde ahora.":
    "Choose a time between one minute and 90 days from now.",
  "Esta conversación ya tiene {0} mensajes programados. Cancela alguno.":
    "This conversation already has {0} scheduled messages. Cancel one.",
  "Ese mensaje ya salió.":
    "That message already went out.",
  "Programar un mensaje para más tarde.":
    "Schedule a message for later.",
  "Ver los mensajes programados de una conversación.":
    "See a conversation's scheduled messages.",
  "Cancelar un mensaje programado.":
    "Cancel a scheduled message.",



















  "Por la API, a una lista solo se le envía texto o un sticker.":
    "Through the API, only text or a sticker can be sent to a list.",


  "7 días":
    "7 days",
  "24 horas":
    "24 hours",
  "90 días":
    "90 days",
  "Abierta":
    "Opened",
  "Al cerrarla no podrás volver a verla.":
    "Once you close it you won't be able to see it again.",
  "Desactivados":
    "Off",
  "Desaparece el {0}":
    "Disappears {0}",
  "Foto":
    "Photo",
  "Los mensajes nuevos de los dos lados desaparecen pasado ese tiempo, con sus archivos. Los que ya se enviaron no cambian. La otra persona puede guardarlos antes, con una captura o reenviándolos.":
    "New messages from both sides disappear after that time, with their files. Those already sent don't change. The other person can keep them before, with a screenshot or by forwarding them.",
  "Mensaje temporal":
    "Disappearing message",
  "Mensajes temporales":
    "Disappearing messages",
  "Mensajes temporales: desaparecen {0} después de enviarse.":
    "Disappearing messages: they disappear {0} after being sent.",
  "Mensajes temporales: {0}":
    "Disappearing messages: {0}",
  "No pudimos abrirla. Inténtalo de nuevo.":
    "We couldn't open it. Try again.",
  "Para ver una vez":
    "View once",
  "Ver una vez":
    "View once",
  "Ver {0} una vez":
    "View {0} once",
  "{0} para ver una vez":
    "{0} to view once",
  "Se activaron o apagaron los mensajes temporales":
    "Disappearing messages were turned on or off",
  "Ya la abriste: solo se puede ver una vez.":
    "You already opened it: it can only be viewed once.",
  "Solo la persona que la recibe puede abrirla.":
    "Only the person who receives it can open it.",





  "Alguien del equipo dejó una nota interna":
    "Someone on the team left an internal note",


  "Alguna de las personas mencionadas no lee esta conversación.":
    "One of the people mentioned doesn't read this conversation.",
  "Avisar a":
    "Notify",
  "Avisó a {0}":
    "Notified {0}",

  "Borrar nota":
    "Delete note",

  "Dejar una nota interna y avisar a alguien del equipo.":
    "Leave an internal note and notify someone on the team.",
  "Guardar nota":
    "Save note",

  "No pudimos borrarla. Inténtalo de nuevo.":
    "We couldn't delete it. Try again.",
  "No pudimos guardar la nota. Inténtalo de nuevo.":
    "We couldn't save the note. Try again.",
  "Nota":
    "Note",
  "Nota interna":
    "Internal note",
  "Nota interna de {0}":
    "Internal note by {0}",


  "Solo la ve tu equipo; el cliente nunca.":
    "Only your team sees it; the customer never does.",
  "Solo quien escribió la nota puede borrarla.":
    "Only whoever wrote the note can delete it.",
  "Ver las notas internas de una conversación y a quién se puede mencionar.":
    "See a conversation's internal notes and who can be mentioned.",
  "1 programado":
    "1 scheduled",
  "1 no salió":
    "1 didn't go out",
  // components/admin/AdminSearch.tsx
  "Buscar": "Search",
  "Buscar organizaciones, cuentas y reportes": "Search organizations, accounts and reports",
  "Nombre, enlace, sitio web, dueño, nota o id": "Name, link, website, owner, note or id",
  "Escribe al menos 2 letras.": "Type at least 2 letters.",
  "No pudimos buscar. Inténtalo de nuevo.": "We couldn't search. Try again.",
  "Buscando…": "Searching…",
  "No encontramos nada con «{0}».": "We found nothing for “{0}”.",
  "Cuenta de organización": "Organization account",
  "Descartado": "Dismissed",
  // components/ChangePhone.tsx, components/PhoneQr.tsx, app/qr
  "Otra persona entra a Mensaju con ese número. Usa otro número.": "Someone else signs in to Mensaju with that number. Use another number.",
  "Otro celular ya escaneó este código. Muestra uno nuevo.": "Another phone already scanned this code. Show a new one.",
  "Todavía no se ha escaneado el código.": "The code hasn't been scanned yet.",
  "Tu teléfono": "Your phone",
  "Con él entras a Mensaju y te encuentran las cuentas que te escriben.": "You sign in to Mensaju with it, and the accounts that write to you find you by it.",
  "Sin teléfono": "No phone",
  "Listo: desde ahora usas este número.": "Done: you use this number from now on.",
  "Cambiar de número": "Change number",
  "Agregar un número": "Add a number",
  "Te enviamos un código al número nuevo. Cuando lo confirmes, el anterior deja de llevar a ti: quien lo tenga después no verá tus conversaciones, que se quedan contigo.": "We'll send a code to the new number. Once you confirm it, the old one no longer leads to you: whoever gets it later won't see your conversations, which stay with you.",
  "Número nuevo": "New number",
  "Ahora no podemos enviar códigos. Inténtalo más tarde.": "We can't send codes right now. Try again later.",
  "No pudimos enviar el código. Inténtalo de nuevo.": "We couldn't send the code. Try again.",
  "Código que enviamos a {0}": "Code we sent to {0}",
  "Confirmando…": "Confirming…",
  "Confirmar número": "Confirm number",
  "Entra en tu celular": "Sign in on your phone",
  "Abre la app de Mensaju en tu celular, toca «Entrar con código QR» y apunta la cámara a este código.": "Open the Mensaju app on your phone, tap “Sign in with QR code” and point the camera at this code.",
  "Código QR para entrar en tu celular": "QR code to sign in on your phone",
  "Vence en unos minutos. No lo compartas: sirve para entrar como tú.": "It expires in a few minutes. Don't share it: it signs in as you.",
  "¿Dejar entrar a {0} como tú?": "Let {0} in as you?",
  "Si no fuiste tú quien escaneó el código, di que no.": "If it wasn't you who scanned the code, say no.",
  "Sí, dejarlo entrar": "Yes, let it in",
  "No": "No",
  "Listo. Ya puedes usar Mensaju en tu celular.": "Done. You can use Mensaju on your phone now.",
  "No dejamos entrar a ese celular.": "We didn't let that phone in.",
  "El código venció.": "The code expired.",
  "Mostrar código QR": "Show QR code",
  "Mostrar otro código": "Show another code",



};
