/**
 * Texts that only server components show (the landing page, the legal pages, the API documentation…):
 * they are left out of the dictionary sent to the browser. lib/texts.test.ts checks that no client
 * component uses one; a text that a client component needs too goes in `en.ts`.
 */
export const enServer = {
  // lib/labels.ts
  "{0} es el nombre que le puso tu equipo al cliente, {1} el que el cliente tiene en su perfil y {2} el teléfono al que tu equipo le escribió en esa conversación; cada uno solo viene si existe.":
    "{0} is the name your team gave the customer, {1} the one in the customer's own profile and {2} the phone your team wrote to in that conversation; each comes only when there is one.",
  // app/page.tsx
  "Una cuenta para cada área": "An account for each area",
  "Ventas, soporte o cobros, cada una con su nombre y su foto. Tus clientes saben con quién hablan.":
    "Sales, support or billing, each with its own name and photo. Your customers know who they're talking to.",
  "Tú decides quién lee y quién responde": "You decide who reads and who replies",
  "Invita a tu equipo y da permisos por cuenta. Nadie tiene que compartir un teléfono ni una contraseña.":
    "Invite your team and give permissions per account. Nobody has to share a phone or a password.",
  "Escribe tú primero": "Write first",
  "Basta con el teléfono o el correo del cliente. Si nunca ha entrado, le avisamos que tiene un mensaje tuyo.":
    "All you need is the customer's phone or email. If they've never signed in, we let them know they have a message from you.",
  "Entras con tu teléfono": "Sign in with your phone",
  "Te enviamos un código y listo. No hay que instalar nada ni recordar otra contraseña.":
    "We send you a code and that's it. Nothing to install, no extra password to remember.",
  "Reconoces a quien es de verdad": "You know who is real",
  "El sello aparece junto al nombre de quienes ya revisamos. En el directorio solo están las cuentas verificadas.":
    "The badge appears next to the name of those we've reviewed. The directory only lists verified accounts.",
  "Respondes como te quede fácil": "Reply however is easiest for you",
  "Con texto, notas de voz, fotos, documentos o stickers.":
    "With text, voice messages, photos, documents or stickers.",
  "Tú pones el volumen": "You control the volume",
  "Silencia o archiva las conversaciones que no quieras tener a la vista, y fija las que sí.":
    "Mute or archive the conversations you don't want in sight, and pin the ones you do.",
  "¿Tienen cita para el jueves?": "Do you have an opening on Thursday?",
  "Ya hice el pago, gracias.": "I've made the payment, thanks.",
  "¿Cada cuánto le doy la pastilla?": "How often should I give her the pill?",
  "Sabes quién te escribe.": "You know who's writing to you.",
  "{0} une a las organizaciones y a sus clientes en una sola conversación, con fotos, videos y audios. El sello muestra cuáles ya verificamos.":
    "{0} brings organizations and their customers together in a single conversation, with photos, videos and audio. The badge shows which ones we've verified.",
  "Abrir mensajes": "Open messages",
  "Ejemplo de una conversación": "Example of a conversation",
  "Tu veterinaria": "Your vet",
  "Citas y resultados": "Appointments and results",
  "Hola, Laura. Los exámenes de Canela salieron bien. ¿La recoges hoy?":
    "Hi, Laura. Canela's tests came back fine. Are you picking her up today?",
  "¡Qué alivio! Paso a las 5.": "What a relief! I'll come by at 5.",
  "Perfecto, aquí te espera.": "Perfect, she'll be waiting for you.",
  "{0} Todo tu equipo atiende desde un mismo lugar.":
    "{0} Your whole team replies from the same place.",
  "Los mensajes de tus clientes dejan de vivir en el celular de una sola persona. Cada quien ve las conversaciones que le tocan y el historial se queda contigo.":
    "Your customers' messages no longer live on one person's phone. Everyone sees the conversations they handle, and the history stays with you.",
  "Ver precios": "See pricing",
  "Ejemplo de la bandeja de un equipo": "Example of a team's inbox",
  "Conéctalo con tus sistemas y con tu IA": "Connect it to your systems and your AI",
  "La API y el MCP vienen con todos los planes, también con el gratis.":
    "The API and MCP come with every plan, including the free one.",
  "Tu tienda, tu agenda o tu software escriben solos: confirmaciones, avisos y recordatorios.":
    "Your store, your calendar or your software writes on its own: confirmations, notices and reminders.",
  "Ejemplo de un mensaje enviado con la API": "Example of a message sent with the API",
  "Hola, Laura. Tu pedido ya salió.": "Hi, Laura. Your order is on its way.",
  "Tu asistente de IA, como Claude o Cursor, lee la bandeja y responde con los permisos que le des.":
    "Your AI assistant, like Claude or Cursor, reads the inbox and replies with the permissions you give it.",
  "Ejemplo de una conversación con un asistente de IA":
    "Example of a conversation with an AI assistant",
  "¿Quién está esperando respuesta?": "Who's waiting for a reply?",
  "Laura pregunta si hay cita el jueves. ¿Le respondo que sí, a las 10?":
    "Laura asks if there's an opening on Thursday. Should I tell her yes, at 10?",
  "Sí, envíaselo.": "Yes, send it.",
  "{0} Habla con quien te atiende, sin hacer fila.":
    "{0} Talk to the people who help you, without waiting in line.",
  "Tu veterinaria, tu banco o el colegio de tus hijos, cada uno en su propia conversación. Preguntas cuando puedes y la respuesta te queda escrita.":
    "Your vet, your bank or your kids' school, each in its own conversation. Ask when you can, and the answer stays in writing.",
  "Entrar con mi teléfono": "Sign in with my phone",
  "Ejemplo de una conversación con un documento y una nota de voz":
    "Example of a conversation with a document and a voice message",
  "El colegio": "The school",
  "Permiso de salida.pdf": "Permission slip.pdf",
  "Aquí está el permiso para el paseo del viernes.":
    "Here's the permission slip for Friday's trip.",
  "Nota de voz de 9 segundos": "9-second voice message",
  "Qué significa el sello": "What the badge means",
  "Cada organización pide su verificación y una persona de nuestro equipo la revisa antes de darle el sello.":
    "Each organization asks to be verified, and someone on our team reviews it before giving it the badge.",
  "Mientras no lo tenga, solo puede enviar 20 mensajes por hora y no aparece en el directorio donde los clientes buscan a quién escribir.":
    "Until it has the badge, it can only send 20 messages per hour and doesn't appear in the directory where customers look for who to write to.",
  // app/admin/layout.tsx
  "Revisión de organizaciones": "Organization review",
  "Solo para el equipo que verifica organizaciones y cuentas.":
    "Only for the team that verifies organizations and accounts.",
  // components/StickerPicker.tsx
  "Un GIF o sticker de KLIPY, solo como un sticker. Mira {0}.": "A GIF or sticker from KLIPY, alone like a sticker. See {0}.",
  "GIFs de KLIPY": "KLIPY GIFs",
  "Para enviar un GIF o un sticker de KLIPY, búscalo tú en su API con tu propia llave de KLIPY y manda en {0} lo que te dio: {1} ({2} o {3}), su {4}, su {5} si quieres, y una de sus direcciones de {6} con su {7} y {8}. Solo se aceptan direcciones https de {9}, tal como KLIPY las da: no guardamos copia del archivo.": "To send a GIF or sticker from KLIPY, search their API yourself with your own KLIPY key and send in {0} what it gave you: {1} ({2} or {3}), its {4}, its {5} if you like, and one of its {6} addresses with its {7} and {8}. Only https addresses on {9} are accepted, as KLIPY gives them: we keep no copy of the file.",
  "El mensaje lo trae en {0}, con {1} {2}, {3} con la dirección de KLIPY y, si es un GIF, {4}. También se puede enviar a una lista de difusión.": "The message carries it in {0}, with {1} {2}, {3} with KLIPY's address and, for a GIF, {4}. It can also be sent to a broadcast list.",
  // app/conversations/page.tsx
  "Sus mensajes, fotos y audios aparecerán aquí.":
    "Its messages, photos and audio will show up here.",
  // app/m/[name]/page.tsx
  "Enlace no disponible": "Link not available",
  "Escríbele a {0}": "Write to {0}",
  "Conversa con {0} en {1}.": "Chat with {0} on {1}.",
  "Todavía no hemos verificado quién es. No le envíes contraseñas ni datos bancarios.":
    "We haven't verified who this is yet. Don't send them passwords or bank details.",
  "Este enlace no está disponible": "This link isn't available",
  "Puede tener un error o haber cambiado. Pídele el enlace de nuevo a quien te lo dio.":
    "It may have a typo or have changed. Ask whoever gave it to you for a new one.",
  "Ir a mis mensajes": "Go to my messages",
  // app/panel/layout.tsx
  "Entra para administrar tus cuentas": "Sign in to manage your accounts",
  "Aquí creas organizaciones, invitas a tu equipo y pides la verificación.":
    "Here you create organizations, invite your team and ask for verification.",
  // components/ApiDocs.tsx
  "Primer mensaje": "First message",
  "Claves y permisos": "Keys and permissions",
  "Permiso: {0}": "Permission: {0}",
  "Envía y lee los mensajes de una cuenta desde tu propio servidor.":
    "Send and read an account's messages from your own server.",
  "En {0}, abre la configuración de la cuenta que va a escribir. Crea una clave en {1} con el permiso «Enviar mensajes» y úsala así:":
    "In {0}, open the settings of the account that will write. Create a key in {1} with the “Send messages” permission and use it like this:",
  "Si no había una conversación con esa persona, se crea. Si nunca ha entrado, le avisamos por SMS o correo que tiene un mensaje.":
    "If there was no conversation with that person, it's created. If they've never signed in, we let them know by SMS or email that they have a message.",
  "Envía la clave en cada petición, en el encabezado {0}. Cada clave pertenece a una sola cuenta: escribe como esa cuenta y solo ve sus conversaciones.":
    "Send the key with every request, in the {0} header. Each key belongs to a single account: it writes as that account and only sees its conversations.",
  "Enviar mensajes: escribir, editar, eliminar, reenviar, reaccionar, subir archivos y ponerle nombre a un cliente.":
    "Send messages: write, edit, delete, forward, react, upload files and give a customer a name.",
  "Guarda la clave solo en tu servidor. Quien la tenga puede escribir como tu cuenta. Si se filtra, revócala en la configuración y deja de funcionar de inmediato.":
    "Keep the key only on your server. Whoever has it can write as your account. If it leaks, revoke it in the settings and it stops working immediately.",
  "Di a quién le escribes con {0} o con {1}.": "Say who you're writing to with {0} or {1}.",
  "Cómo lo identificas: {0}, {1} o {2} (documento).":
    "How you identify them: {0}, {1} or {2} (ID document).",
  "Opcional. Cómo lo llama tu equipo; el cliente no lo ve. Reemplaza el nombre anterior.":
    "Optional. What your team calls them; the customer doesn't see it. It replaces the previous name.",
  "Para responder en una conversación que ya existe.":
    "To reply in a conversation that already exists.",
  "El mensaje, de hasta 4096 caracteres. Es opcional si envías archivos.":
    "The message, up to 4096 characters. Optional if you send files.",
  "Hasta 10 archivos, solo con {0}. Mira {1}.": "Up to 10 files, only with {0}. See {1}.",
  "Un sticker. Va solo, sin {0} ni {1}. Mira {2}.":
    "A sticker. It goes alone, without {0} or {1}. See {2}.",
  "Opcional. El mensaje de esa conversación al que respondes; se muestra citado.":
    "Optional. The message in that conversation you're replying to; it's shown quoted.",
  "Opcional. Un identificador tuyo, distinto para cada mensaje, de hasta 64 caracteres. Si repites la petición con el mismo, recibes el mensaje que ya se envió (con código 200) en vez de un duplicado.":
    "Optional. An identifier of your own, different for each message, up to 64 characters. If you repeat the request with the same one, you get the message already sent (with code 200) instead of a duplicate.",
  "Respuesta 201": "201 response",
  "{0} pasa de {1} a {2} y a {3} cuando el cliente lo recibe y lo lee.":
    "{0} goes from {1} to {2} and {3} when the customer receives and reads it.",
  "Las conversaciones de la cuenta, con la más reciente primero.":
    "The account's conversations, most recent first.",
  "Busca por nombre del cliente, teléfono o texto de los mensajes. No distingue mayúsculas ni tildes. Usa de 2 a 100 caracteres y, para un teléfono, al menos sus últimos 7 números. Hasta 30 búsquedas por minuto.":
    "Searches by customer name, phone or message text. It ignores case and accents. Use 2 to 100 characters and, for a phone, at least its last 7 digits. Up to 30 searches a minute.",
  "Cuántas traer, de 1 a 100. Si no lo envías, son 50.":
    "How many to return, from 1 to 100. If you don't send it, 50.",
  "El {0} de la respuesta anterior, para traer las que siguen.":
    "The {0} from the previous response, to get the next ones.",
  "Respuesta 200": "200 response",
  "{0} solo viene cuando la búsqueda coincide con un mensaje, y {1} solo cuando hay más resultados. {2} dice quién escribió de último y si ya se leyó.":
    "{0} only comes when the search matches a message, and {1} only when there are more results. {2} says who wrote last and whether it's been read.",
  "Una sola conversación, dentro de {0}.": "A single conversation, inside {0}.",
  "Cambia el nombre del cliente ({0}) o el identificador que le da tu organización ({1}); envía uno o los dos, y {2} para quitarlo. Si otro contacto de la cuenta ya tiene ese identificador, responde {3}.":
    "Changes the customer's name ({0}) or the identifier your organization gives them ({1}); send one or both, and {2} to remove it. If another contact of the account already has that identifier, it answers {3}.",
  "Opcional. El identificador que tu organización le da a este contacto (código de cliente, número de afiliado…), de hasta 64 caracteres; el cliente no lo ve. Es único en la cuenta: si otro contacto ya lo tiene, responde {0} y no se envía nada.":
    "Optional. The identifier your organization gives this contact (customer code, member number…), up to 64 characters; the customer doesn't see it. It's unique in the account: if another contact already has it, it answers {0} and nothing is sent.",
  "Trae solo el contacto que tiene ese identificador de tu organización, exacto. Así encuentras la conversación para responder con su conversationId.":
    "Returns only the contact with that identifier of your organization, exactly. That's how you find the conversation to reply with its conversationId.",
  "{0} es el identificador que tu organización le dio al contacto; la búsqueda con {1} también lo encuentra, completo.":
    "{0} is the identifier your organization gave the contact; searching with {1} finds it too, whole.",
  "Otro contacto de la cuenta ya tiene ese identificador.": "Another contact of the account already has that identifier.",
  "Busca un texto en la conversación, sin distinguir mayúsculas ni tildes. Responde con {0}, del más reciente al más antiguo: {1}, {2}, {3} y {4}.":
    "Searches for text in the conversation, ignoring case and accents. Responds with {0}, newest to oldest: {1}, {2}, {3} and {4}.",
  "Marca como leído todo lo que escribió el cliente. Responde con {0}, los mensajes que cambiaron.":
    "Marks everything the customer wrote as read. Responds with {0}, the messages that changed.",
  "Marca un solo mensaje del cliente. Envía {0} o {1}.":
    "Marks a single message from the customer. Send {0} or {1}.",
  "Marca como entregado lo que escribió el cliente en hasta 100 conversaciones, sin marcarlo como leído. Envía {0}. Responde {1}.":
    "Marks what the customer wrote in up to 100 conversations as delivered, without marking it as read. Send {0}. Responds {1}.",
  "Cambia el texto de un mensaje de tu cuenta, con {0}, hasta 15 minutos después de enviarlo.":
    "Changes the text of a message from your account, with {0}, up to 15 minutes after sending it.",
  "Elimina para todos un mensaje de tu cuenta, hasta 48 horas después de enviarlo. Borra también sus archivos.":
    "Deletes a message from your account for everyone, up to 48 hours after sending it. It also deletes its files.",
  "Reenvía un mensaje a entre 1 y 5 conversaciones. Envía {0} y, si quieres, {1} (hasta 36 caracteres): un reintento con el mismo devuelve las copias ya hechas. Cada copia cuenta como un mensaje enviado, y responde lo mismo que un envío a esa conversación.":
    "Forwards a message to 1 to 5 conversations. Send {0} and, if you like, {1} (up to 36 characters): a retry with the same one returns the copies already made. Each copy counts as a sent message, and answers the same as a send to that conversation.",
  "Le muestra al cliente «escribiendo…» durante unos segundos. Envía {0}, o {1} para «grabando audio…».":
    "Shows the customer “typing…” for a few seconds. Send {0}, or {1} for “recording audio…”.",
  "Reacciona a un mensaje. La cuenta tiene una sola reacción por mensaje: una nueva reemplaza la anterior, y {0} la quita. Los mensajes traen las de ambas partes en {1}.":
    "Reacts to a message. The account has a single reaction per message: a new one replaces the previous one, and {0} removes it. Messages include both sides' reactions in {1}.",
  "Los paquetes que se pueden usar en una conversación: los de tu organización y los de Mensaju. Envía el {0} de un sticker en {1}.":
    "The packs that can be used in a conversation: your organization's and Mensaju's. Send a sticker's {0} in {1}.",
  "{0} es relativa a la dirección de este sitio, pública y permanente. Los mensajes con un sticker lo traen en {1}. Crea los tuyos en {2}.":
    "{0} is relative to this site's address, public and permanent. Messages with a sticker include it in {1}. Create your own in {2}.",
  "Hasta 15 MB": "Up to 15 MB",
  "Hasta 100 MB": "Up to 100 MB",
  "Hasta 25 MB": "Up to 25 MB",
  "Hasta 100 MB. PDF, Word, Excel, PowerPoint, OpenDocument, RTF, TXT, CSV, ICS, VCF, ZIP y HEIC.":
    "Up to 100 MB. PDF, Word, Excel, PowerPoint, OpenDocument, RTF, TXT, CSV, ICS, VCF, ZIP and HEIC.",
  "En {0}, abre la configuración de la cuenta y entra a {1}.":
    "In {0}, open the account's settings and go to {1}.",
  "Sin verificar, 20 mensajes por hora entre todas las cuentas de la organización.":
    "Without verification, 20 messages per hour across all the organization's accounts.",
  "Los de tu plan, también entre todas las cuentas: mensajes por día y contactos al mes. Un contacto es cada cliente distinto al que le escribes en el mes. {0}.":
    "Your plan's limits, also across all accounts: messages per day and contacts per month. A contact is each different customer you write to in the month. {0}.",
  "Ver los planes": "See the plans",
  "600 peticiones por minuto con cada clave. Las que llegan sin una clave válida se cuentan por dirección IP.":
    "600 requests per minute with each key. Those that arrive without a valid key are counted by IP address.",
  "Por MCP, 300 peticiones y 10 búsquedas en toda la bandeja por minuto con cada clave.":
    "Through MCP, 300 requests and 10 inbox-wide searches per minute with each key.",
  "Al pasar un límite la respuesta es {0}. Espera antes de intentarlo otra vez.":
    "When you go over a limit, the response is {0}. Wait before trying again.",
  "El código HTTP dice qué tipo de error fue y {0} dice cuál:":
    "The HTTP code says what kind of error it was and {0} says which one:",
  "Respuesta 403": "403 response",
  "Falta un dato o no es válido. {0} dice cuál.":
    "Something is missing or not valid. {0} says what.",
  "El cuerpo de la petición no es JSON válido.": "The request body isn't valid JSON.",
  "El {0} no corresponde al {1}, o ese documento no se permite.":
    "The {0} doesn't match the {1}, or that document isn't allowed.",
  "El mensaje no tiene texto que cambiar.": "The message has no text to change.",
  "Los archivos necesitan {0}.": "Files need {0}.",
  "Ese sticker no existe, se quitó o es de otra organización.":
    "That sticker doesn't exist, was removed or belongs to another organization.",
  "El mensaje de {0} no está en esa conversación.":
    "The message in {0} isn't in that conversation.",
  "La clave no existe, venció o fue revocada.": "The key doesn't exist, expired or was revoked.",
  "La clave no tiene ese permiso, o la conversación es de otra cuenta.":
    "The key doesn't have that permission, or the conversation belongs to another account.",
  "Solo puedes cambiar los mensajes que escribió tu cuenta.":
    "You can only change messages your account wrote.",
  "La cuenta está suspendida o no fue aprobada.": "The account is suspended or wasn't approved.",
  "No existe.": "It doesn't exist.",
  "Ya pasó el tiempo para editar o eliminar ese mensaje.":
    "It's too late to edit or delete that message.",
  "El archivo pasa del tamaño permitido.": "The file is over the allowed size.",
  "Llegaste a los 20 mensajes por hora de una cuenta sin verificar.":
    "You've reached the 20 messages per hour of an unverified account.",
  "Se acabaron los mensajes de hoy de tu plan. Se renuevan a la medianoche, hora de Colombia.":
    "You've used all of today's messages in your plan. They reset at midnight, Colombian time.",
  "Se acabaron los contactos nuevos del mes. Puedes seguir con los clientes a los que ya les escribiste este mes.":
    "You've used all of the month's new contacts. You can keep writing to customers you've already messaged this month.",
  "Perfil de la cuenta":
    "Account profile",
  "Leer mensajes: ver conversaciones y mensajes, descargar sus archivos y marcarlos como leídos.":
    "Read messages: view conversations and messages, download their files and mark them as read.",
  "Editar el perfil: el nombre, la descripción, la foto, el enlace y los demás datos que ven tus clientes.":
    "Edit the profile: the name, description, photo, link and the other details your customers see.",
  "Se envían en una conversación que ya existe, en dos pasos: subes el archivo y envías el mensaje con el {0} que te devolvemos.":
    "They're sent in a conversation that already exists, in two steps: you upload the file and send the message with the {0} we give you back.",
  "1. Sube el archivo":
    "1. Upload the file",
  "El cuerpo de la petición es el archivo, y {0} dice qué es. Un documento necesita también {1}, con su extensión; si no sabes su tipo, envía {2} y lo tomamos del nombre.":
    "The request body is the file, and {0} says what it is. A document also needs {1}, with its extension; if you don't know its type, send {2} and we take it from the name.",
  "2. Envía el mensaje":
    "2. Send the message",
  "Aquí está tu factura.":
    "Here's your invoice.",
  "El tipo sale de {0}: imagen, video o audio, y documento todo lo demás.":
    "The type comes from {0}: image, video or audio, and document for everything else.",
  "Al leer mensajes, cada archivo trae su {0} y una {1} para descargarlo con la misma clave, relativa a la dirección de este sitio. Se puede descargar mientras el mensaje exista.":
    "When you read messages, each file includes its {0} and a {1} to download it with the same key, relative to this site's address. It can be downloaded as long as the message exists.",
  "cualquiera":
    "any",
  "Lo que ven tus clientes de la cuenta de la clave.":
    "What your customers see of the key's account.",
  "Te ayudamos con tus pedidos.":
    "We help you with your orders.",
  "{0} y {1} son relativos a la dirección de este sitio. {2} descarga la foto con la misma clave; {3} indica que es la de la organización, porque la cuenta no tiene una propia.":
    "{0} and {1} are relative to this site's address. {2} downloads the photo with the same key; {3} means it's the organization's, because the account has none of its own.",
  "Cambia los campos que envíes. En los opcionales, {0} lo quita. Responde con el perfil.":
    "Changes the fields you send. In the optional ones, {0} removes it. Responds with the profile.",
  "El nombre, de hasta 200 caracteres.":
    "The name, up to 200 characters.",
  "Opcional. Hasta 1000 caracteres.":
    "Optional. Up to 1000 characters.",
  "Opcional. El nombre del enlace público ({0}): de 3 a 30 letras minúsculas, números y guiones. En una cuenta de organización solo se elige el canal, {1} o {2}, y solo con la organización verificada; antes, el enlace es al azar. El enlace anterior sigue funcionando.":
    "Optional. The name of the public link ({0}): 3 to 30 lowercase letters, numbers and hyphens. An organization account chooses only the channel, {1} or {2}, and only once the organization is verified; until then the link is random. The old link keeps working.",
  "Opcional. El código ISO del país, como {0}.":
    "Optional. The country's ISO code, like {0}.",
  "Opcional. La zona horaria, como {0}.":
    "Optional. The time zone, like {0}.",
  "Opcional. {0}, {1} o {2}: el idioma de los avisos a quien aún no ha entrado.":
    "Optional. {0}, {1} or {2}: the language of the notices to people who haven't signed in yet.",
  "Hasta 5 direcciones.":
    "Up to 5 addresses.",
  "El cuerpo de la petición es la foto: JPEG, PNG, WebP o GIF, de hasta 5 MB. Una cuenta personal muestra la foto de su dueño, que no se cambia por aquí.":
    "The request body is the photo: JPEG, PNG, WebP or GIF, up to 5 MB. A personal account shows its owner's photo, which isn't changed here.",
  "Quita la foto de la cuenta. Vuelve a verse la de su organización, si tiene.":
    "Removes the account's photo. Its organization's shows again, if it has one.",
  "Ese {0} no se subió a esa conversación.":
    "That {0} wasn't uploaded to that conversation.",
  "La foto no es JPEG, PNG, WebP ni GIF.":
    "The photo isn't JPEG, PNG, WebP or GIF.",
  "Una cuenta personal muestra la foto de su dueño.":
    "A personal account shows its owner's photo.",
  "Otra cuenta ya usa ese nombre de enlace.":
    "Another account already uses that link name.",
  "La organización aún no está verificada: su enlace es al azar.":
    "The organization isn't verified yet: its link is random.",
  "Falta el encabezado {0}.":
    "The {0} header is missing.",
  "Solo para las apps de Android y iPhone: esa versión ya no funciona y hay que actualizarla. Tu servidor no lo recibe.":
    "Only for the Android and iPhone apps: that version no longer works and must be updated. Your server never gets it.",
  "La foto pasa de 5 MB.":
    "The photo is over 5 MB.",
  // app/pricing/page.tsx
  "Planes para organizaciones: gratis hasta {0} contactos al mes, Premium hasta {1} y Enterprise a tu medida.":
    "Plans for organizations: free up to {0} contacts per month, Premium up to {1} and Enterprise made to measure.",
  // components/LegalNotice.tsx, components/LegalPage.tsx, components/SiteFooter.tsx
  "Política de tratamiento de datos": "Data processing policy",
  "Última actualización: {0}": "Last updated: {0}",
  // lib/legal.ts
  "Cómo eliminar tu cuenta de Mensaju, qué datos se borran y cuáles se conservan.":
    "How to delete your Mensaju account, what data is deleted and what is kept.",
  "Tu ubicación, precisa o aproximada según el permiso que des, solo cuando eliges enviarla en una conversación. La aplicación mira dónde estás al abrir esa opción y solo nos llega si la envías. No te seguimos ni consultamos tu ubicación en segundo plano.":
    "Your location, precise or approximate depending on the permission you give, only when you choose to send it in a conversation. The app checks where you are when you open that option, and we only receive it if you send it. We don't track you or check your location in the background.",
  "Los contactos que eliges enviar en una conversación: nombre, teléfono y correo de esa persona. De la agenda de tu teléfono la aplicación solo recibe el contacto que escoges; no lee ni copia los demás.":
    "The contacts you choose to send in a conversation: that person's name, phone number and email. From your phone's address book the app only receives the contact you pick; it doesn't read or copy the others.",
  "Identificadores: los de tu usuario y tus cuentas en Mensaju, y el que el servicio de notificaciones le da a tu teléfono o navegador, para avisarte de los mensajes nuevos. Ese lo quitamos cuando cierras sesión.":
    "Identifiers: those of your user and your accounts in Mensaju, and the one the notification service gives your phone or browser, to let you know about new messages. We remove that one when you sign out.",
  "Lo que buscas en la aplicación: usamos el texto para mostrarte los resultados. No lo guardamos en tu cuenta, pero puede quedar en los registros técnicos del servidor.":
    "What you search for in the app: we use the text to show you the results. We don't keep it in your account, but it may remain in the server's technical logs.",
  "Los GIFs y stickers de KLIPY se buscan y se cargan directamente desde tu teléfono o navegador. KLIPY recibe lo que escribes en ese buscador, cuál envías, tu dirección IP, el país de tu dispositivo y un código que no le dice quién eres.":
    "GIFs and stickers from KLIPY are searched and loaded directly from your phone or browser. KLIPY receives what you type in that search box, which one you send, your IP address, your device's country and a code that doesn't tell it who you are.",
  "Los mensajes temporales se borran cuando vencen, y las fotos y videos para ver una vez, después de abrirse. Los demás mensajes no tienen un plazo fijo: se guardan hasta que se eliminan para todos o hasta que borras tus datos. En {2} explicamos qué se borra y qué se conserva.":
    "Disappearing messages are deleted when they expire, and view-once photos and videos after they are opened. Other messages have no fixed period: they are kept until they are deleted for everyone or until you delete your data. In {2} we explain what is deleted and what is kept.",
  "También puedes descargar o borrar tus datos sin escribirnos, en {3}. Los pasos están en {2}.":
    "You can also download or delete your data without writing to us, at {3}. The steps are in {2}.",
  "Cómo eliminar tu cuenta y tus datos":
    "How to delete your account and your data",
  "Si usas Mensaju para conversar con organizaciones, puedes borrar tus datos desde la aplicación o desde la web. No se puede deshacer. Si quieres una copia, descárgala antes en {3}.":
    "If you use Mensaju to talk to organizations, you can delete your data from the app or from the web. It can't be undone. If you want a copy, download it first at {3}.",
  "En la aplicación Mensaju: abre Ajustes, toca «Borrar mis datos», marca la casilla y confirma. Si no ves esa opción, por ejemplo porque entraste con tu correo o con Google, hazlo en la web.":
    "In the Mensaju app: open Settings, tap “Delete my data”, tick the box and confirm. If you don't see that option, for example because you signed in with your email or Google, do it on the web.",
  "En la web: entra en {4} igual que en la aplicación, abre {3}, busca «Borra tus datos», marca la casilla y pulsa «Borrar mis datos».":
    "On the web: sign in at {4} the same way as in the app, open {3}, find “Delete your data”, tick the box and press “Delete my data”.",
  "Por correo, si no puedes entrar: escríbenos a {0} y dinos el teléfono o el correo de tu cuenta.":
    "By email, if you can't sign in: write to us at {0} and tell us your account's phone number or email.",
  "Qué se borra":
    "What is deleted",
  "Tus datos de contacto se borran y tus sesiones se cierran en el acto. Las conversaciones y sus archivos se borran justo después, en segundo plano.":
    "Your contact details are deleted and your sessions end at once. Conversations and their files are deleted right after, in the background.",
  "Tu nombre, tus teléfonos y correos, y tu número de documento si una organización lo registró.":
    "Your name, your phone numbers and emails, and your ID document number if an organization recorded it.",
  "Tus conversaciones con todas las cuentas, también para ellas: mensajes, fotos, videos, notas de voz, documentos, ubicaciones y contactos enviados.":
    "Your conversations with every account, for them too: messages, photos, videos, voice messages, documents, locations and contacts sent.",
  "Los identificadores de tus teléfonos y navegadores para las notificaciones, y tus preferencias.":
    "The identifiers of your phones and browsers for notifications, and your preferences.",
  "Qué se conserva y por cuánto tiempo":
    "What is kept and for how long",
  "Los reportes que hiciste sobre una cuenta: el motivo, tu nota y un resumen de hasta 10 de los últimos mensajes. Se desvinculan de ti y se conservan como prueba, sin un plazo fijo.":
    "The reports you made about an account: the reason, your note and a summary of up to 10 of the last messages. They are unlinked from you and kept as evidence, with no fixed period.",
  "Tu usuario para iniciar sesión, si tienes uno, con tu nombre, tu correo o tu teléfono: se conserva hasta que lo elimines, como explicamos en la sección siguiente.":
    "Your sign-in user, if you have one, with your name, your email or your phone number: it is kept until you delete it, as we explain in the next section.",
  "Un código interno de la cuenta borrada, sin tu nombre ni tus datos de contacto: 31 días, para que ninguna sesión que quedó abierta vuelva a funcionar.":
    "An internal code of the deleted account, without your name or contact details: 31 days, so that no session left open works again.",
  "Las copias de seguridad y los registros técnicos: hasta que se borran en su ciclo normal.":
    "Backups and technical logs: until they are deleted in their normal cycle.",
  "Lo que una organización reenvió a otra conversación o copió a sus propios sistemas: mientras ella lo conserve. Pídele a ella que lo borre.":
    "What an organization forwarded to another conversation or copied to its own systems: for as long as it keeps it. Ask the organization to delete it.",
  "Lo que la ley nos obligue a conservar o haga falta para atender un reclamo, solo durante ese tiempo.":
    "What the law requires us to keep or is needed to handle a complaint, only for that time.",
  "Si entras con correo o Google, o trabajas en una organización":
    "If you sign in with email or Google, or work in an organization",
  "Tu usuario para iniciar sesión se elimina aparte, en la web:":
    "Your sign-in user is deleted separately, on the web:",
  "Entra en {4} y toca tu foto, en la parte de arriba.":
    "Sign in at {4} and tap your photo, at the top.",
  "Elige «Administrar cuenta» y luego «Seguridad».":
    "Choose “Manage account” and then “Security”.",
  "Pulsa «Eliminar cuenta» y confirma.":
    "Press “Delete account” and confirm.",
  "Se borran tu usuario con tu nombre y tu foto, tu acceso a las organizaciones y cuentas, tus preferencias y los identificadores de tus dispositivos. Tu cuenta personal queda suspendida y sus claves de API dejan de funcionar. Si eras el único administrador de una organización, pasa a serlo el miembro más antiguo.":
    "We delete your user with your name and photo, your access to organizations and accounts, your preferences and your devices' identifiers. Your personal account is suspended and its API keys stop working. If you were an organization's only admin, its longest-standing member becomes one.",
  "Se conservan, sin un plazo fijo, las organizaciones, los mensajes que enviaste en nombre de una cuenta y tu cuenta personal suspendida, porque también son el historial de la organización y de sus clientes. Tampoco se borran tu teléfono, tu correo ni las conversaciones en las que tú eres el cliente.":
    "We keep, with no fixed period, the organizations, the messages you sent on behalf of an account and your suspended personal account, because they are also the history of the organization and its customers. Your phone number, your email and the conversations where you are the customer aren't deleted either.",
  "Para borrar todo de una vez, escríbenos a {0} desde el correo de tu cuenta y dinos que quieres eliminar tu usuario y todos tus datos.":
    "To delete everything at once, write to us at {0} from your account's email and tell us you want to delete your user and all your data.",
  "Cuánto tardamos y más información":
    "How long we take and more information",
  "Lo que borras tú mismo no necesita nuestra aprobación. Las solicitudes por correo las respondemos en máximo 15 días hábiles. Tus derechos y el uso que damos a tus datos están en la {1}.":
    "What you delete yourself doesn't need our approval. We answer requests by email within 15 business days at most. Your rights and how we use your data are in the {1}.",
  "Quién es el responsable": "Who is responsible",
  "Mensaju es el responsable de los datos personales que se tratan en mensaju.com y en sus aplicaciones. Para cualquier pregunta, consulta o reclamo sobre tus datos escríbenos a {0}.":
    "Mensaju is responsible for the personal data processed on mensaju.com and in its apps. For any question, request or complaint about your data, write to us at {0}.",
  "Qué datos tratamos": "What data we process",
  "Solo pedimos lo necesario para que puedas conversar:":
    "We only ask for what you need to have conversations:",
  "De quienes atienden en una organización o tienen una cuenta personal: nombre, correo, teléfono si lo confirman, foto de perfil, las organizaciones y cuentas a las que pertenecen y sus permisos.":
    "From people who work in an organization or have a personal account: name, email, phone number if they confirm one, profile photo, the organizations and accounts they belong to and their permissions.",
  "De las personas que escriben o reciben mensajes: número de teléfono, correo si lo usas para entrar, el nombre que des, el idioma que prefieres y cuándo usaste Mensaju por última vez. Una organización también puede registrar tu correo, tu número de documento y el nombre con el que te conoce.":
    "From people who write or receive messages: phone number, email if you use it to sign in, the name you give, the language you prefer and when you last used Mensaju. An organization can also record your email, your ID document number and the name it knows you by.",
  "Lo que se envía en las conversaciones: textos, fotos, videos, notas de voz y su transcripción, documentos, stickers, GIFs, encuestas, reacciones y si cada mensaje fue entregado y leído.":
    "What is sent in conversations: texts, photos, videos, voice messages and their transcription, documents, stickers, GIFs, polls, reactions and whether each message was delivered and read.",
  "Datos técnicos: dirección IP, navegador o dispositivo, los permisos de notificaciones que concedas y las fechas de entrada.":
    "Technical data: IP address, browser or device, the notification permissions you grant and sign-in dates.",
  "Para qué los usamos": "What we use it for",
  "Usamos tus datos para:": "We use your data to:",
  "Dejarte entrar y confirmar tu teléfono con un código por mensaje de texto o WhatsApp.":
    "Let you sign in and confirm your phone with a code by text message or WhatsApp.",
  "Entregar los mensajes, mostrarlos en tus conversaciones y avisarte de los nuevos.":
    "Deliver messages, show them in your conversations and let you know about new ones.",
  "Avisarle a alguien que nunca ha entrado que una organización le escribió.":
    "Let someone who has never signed in know that an organization wrote to them.",
  "Revisar y verificar organizaciones y cuentas antes de darles el sello.":
    "Review and verify organizations and accounts before giving them the seal.",
  "Cuidar la plataforma: aplicar límites de envío, detectar abusos y prevenir fraudes.":
    "Look after the platform: apply sending limits, detect abuse and prevent fraud.",
  "Responder tus solicitudes y enviarte correos sobre tu cuenta, tu plan o tu verificación.":
    "Answer your requests and send you emails about your account, your plan or your verification.",
  "Cumplir con la ley y con las órdenes de las autoridades.":
    "Comply with the law and with orders from the authorities.",
  "Lo que no hacemos": "What we don't do",
  "No vendemos tus datos. No usamos el contenido de tus conversaciones para publicidad ni lo compartimos con anunciantes. No usamos cookies de publicidad ni de rastreo.":
    "We don't sell your data. We don't use the content of your conversations for advertising or share it with advertisers. We don't use advertising or tracking cookies.",
  "Datos que las organizaciones tratan de sus clientes":
    "Data organizations process about their customers",
  "Cuando una organización te escribe o guarda tu teléfono, tu correo o el nombre con el que te conoce, esa organización es la responsable de esos datos y debe tener tu autorización para contactarte. Mensaju actúa como encargado: los guarda y los transmite por cuenta de ella, siguiendo sus instrucciones y esta política.":
    "When an organization writes to you or saves your phone, your email or the name it knows you by, that organization is responsible for that data and must have your authorization to contact you. Mensaju acts as a processor: it stores and transmits that data on the organization's behalf, following its instructions and this policy.",
  "Si quieres que una organización deje de escribirte o corrija o borre tus datos, pídeselo a ella en la misma conversación. Si no te responde, escríbenos a {0} y te ayudamos.":
    "If you want an organization to stop writing to you, or to correct or delete your data, ask it in the same conversation. If it doesn't answer, write to us at {0} and we'll help you.",
  "Tu autorización": "Your authorization",
  "Al entrar a Mensaju nos autorizas a tratar tus datos como explica esta política. No te pedimos datos sensibles, como los de salud, y no estás obligado a compartirlos. Si decides enviarlos en una conversación, lo haces porque quieres y solo los verá quien participa en ella.":
    "By signing in to Mensaju you authorize us to process your data as this policy explains. We don't ask for sensitive data, such as health data, and you're not required to share it. If you choose to send it in a conversation, you do so because you want to, and only the people in that conversation will see it.",
  "Mensaju es solo para mayores de 18 años. No tratamos a sabiendas datos de menores de edad; si descubrimos una cuenta de un menor, la cerramos y borramos sus datos.":
    "Mensaju is only for people over 18. We don't knowingly process data from minors; if we find an account belonging to a minor, we close it and delete its data.",
  "Con quién los compartimos": "Who we share it with",
  "Tus mensajes solo los ven las personas de la conversación: tú y el equipo de la cuenta que te atiende, según los permisos que le dé su organización, incluidas las integraciones que esa organización conecte con su clave de API.":
    "Your messages are only seen by the people in the conversation: you and the team of the account that serves you, according to the permissions its organization gives them, including the integrations that organization connects with its API key.",
  "Para funcionar nos apoyamos en proveedores que tratan los datos solo por cuenta nuestra: Clerk para iniciar sesión, MongoDB Atlas para la base de datos, Amazon Web Services o Cloudflare para los archivos, Cloudflare para transcribir las notas de voz, Railway para los servidores, Ably para los mensajes en tiempo real, Onurix para los mensajes de texto, Atria y WhatsApp para los códigos por WhatsApp, Resend para los correos y los servicios de notificaciones de Google, Apple y de cada navegador.":
    "To work we rely on providers that process data only on our behalf: Clerk for sign-in, MongoDB Atlas for the database, Amazon Web Services or Cloudflare for files, Cloudflare to transcribe voice messages, Railway for servers, Ably for real-time messages, Onurix for text messages, Atria and WhatsApp for WhatsApp codes, Resend for emails, and the notification services of Google, Apple and each browser.",
  "Algunos de estos proveedores guardan los datos fuera de Colombia, principalmente en Estados Unidos. Solo trabajamos con quienes ofrecen niveles adecuados de protección y se comprometen por contrato a cuidarlos. Al aceptar esta política autorizas esa transferencia.":
    "Some of these providers store data outside Colombia, mainly in the United States. We only work with those that offer adequate levels of protection and commit by contract to look after it. By accepting this policy you authorize that transfer.",
  "También entregaremos datos a una autoridad cuando una ley o una orden judicial lo exija.":
    "We will also hand over data to an authority when a law or a court order requires it.",
  "Cuánto tiempo los guardamos": "How long we keep it",
  "Guardamos tus datos mientras uses Mensaju. Los mensajes que se eliminan para todos pierden su contenido de inmediato. Cuando pides que borremos tus datos, lo hacemos salvo lo que la ley nos obligue a conservar o lo que haga falta para atender un reclamo; las copias de seguridad se borran en su ciclo normal.":
    "We keep your data while you use Mensaju. Messages deleted for everyone lose their content immediately. When you ask us to delete your data, we do so except for what the law requires us to keep or what is needed to handle a complaint; backups are deleted in their normal cycle.",
  "Cómo los cuidamos": "How we protect it",
  "Todo viaja cifrado por HTTPS. Los archivos se descargan con enlaces que vencen solos, las claves de API se guardan cifradas y cada persona del equipo solo ve las cuentas a las que tiene permiso. Ningún sistema es infalible: si ocurre un incidente que afecte tus datos, te avisaremos y lo informaremos a la Superintendencia de Industria y Comercio como manda la ley.":
    "Everything travels encrypted over HTTPS. Files are downloaded through links that expire on their own, API keys are stored encrypted and each team member only sees the accounts they have permission for. No system is infallible: if an incident affects your data, we will let you know and report it to the Superintendencia de Industria y Comercio as the law requires.",
  "Tus derechos": "Your rights",
  "Como titular de tus datos puedes, sin costo:": "As the owner of your data you can, at no cost:",
  "Conocer, actualizar y corregir tus datos.": "Know, update and correct your data.",
  "Pedir prueba de la autorización que nos diste.":
    "Ask for proof of the authorization you gave us.",
  "Saber cómo hemos usado tus datos.": "Find out how we've used your data.",
  "Revocar la autorización y pedir que borremos tus datos, cuando no haya un deber legal o contractual de conservarlos.":
    "Revoke your authorization and ask us to delete your data, when there's no legal or contractual duty to keep it.",
  "Presentar quejas ante la Superintendencia de Industria y Comercio, después de haber acudido a nosotros.":
    "File complaints with the Superintendencia de Industria y Comercio, after having come to us first.",
  "Cómo ejercerlos": "How to exercise them",
  "Escríbenos a {0} desde el correo o con el teléfono de tu cuenta, cuéntanos qué necesitas y cómo te contactamos. Si lo pide otra persona por ti, debe demostrar que te representa.":
    "Write to us at {0} from your account's email or with its phone, tell us what you need and how to reach you. If someone else asks on your behalf, they must prove they represent you.",
  "Respondemos las consultas en máximo 10 días hábiles y los reclamos en máximo 15 días hábiles. Si necesitamos más tiempo te diremos por qué, y no tardaremos más de 5 días hábiles adicionales en una consulta ni 8 en un reclamo. Si a tu reclamo le falta información, te la pediremos dentro de los 5 días hábiles siguientes.":
    "We answer requests within 10 business days at most and complaints within 15 business days at most. If we need more time we'll tell you why, and we won't take more than 5 additional business days for a request or 8 for a complaint. If your complaint is missing information, we'll ask you for it within the following 5 business days.",
  "Cookies y almacenamiento del navegador": "Cookies and browser storage",
  "Usamos cookies y el almacenamiento de tu navegador solo para mantener tu sesión abierta, recordar tu idioma y tu cuenta elegida, y enviarte notificaciones si las activas. Si las borras tendrás que volver a entrar.":
    "We use cookies and your browser's storage only to keep you signed in, remember your language and the account you chose, and send you notifications if you turn them on. If you delete them you'll have to sign in again.",
  "Cambios a esta política": "Changes to this policy",
  "Si cambiamos esta política publicaremos la nueva versión aquí, con su fecha. Si el cambio afecta cómo usamos tus datos, te avisaremos antes de aplicarlo. Esta política rige desde la fecha de su última actualización.":
    "If we change this policy we'll publish the new version here, with its date. If the change affects how we use your data, we'll let you know before applying it. This policy applies from the date of its last update.",
  "Qué es Mensaju": "What Mensaju is",
  "Mensaju es un servicio de mensajería donde las organizaciones y las personas conversan en un solo hilo por cliente, desde la web y las aplicaciones. Estos términos son el acuerdo entre tú y Mensaju para usarlo. Al entrar o crear una cuenta los aceptas, junto con la {1}. Si no estás de acuerdo, no uses el servicio.":
    "Mensaju is a messaging service where organizations and people talk in a single thread per customer, on the web and in the apps. These terms are the agreement between you and Mensaju to use it. By signing in or creating an account you accept them, along with the {1}. If you don't agree, don't use the service.",
  "Quién puede usarlo": "Who can use it",
  "Debes ser mayor de 18 años y dar datos verdaderos. Eres responsable de lo que se haga con tu sesión, así que no la compartas y avísanos si crees que alguien entró a tu cuenta.":
    "You must be over 18 and give true information. You're responsible for what's done with your session, so don't share it and let us know if you think someone got into your account.",
  "Si creas una organización, declaras que puedes representarla. Sus administradores deciden quién del equipo entra, qué cuentas ve y si puede responder, y responden por lo que haga su equipo y por las claves de API e integraciones que creen.":
    "If you create an organization, you state that you can represent it. Its admins decide who on the team gets in, which accounts they see and whether they can reply, and they answer for what their team does and for the API keys and integrations they create.",
  "Verificación y sello": "Verification and seal",
  "Una persona de nuestro equipo revisa cada organización o cuenta que pide verificación. Podemos pedir documentos, negar el sello o quitarlo si la información deja de ser cierta o si se incumplen estos términos. Mientras no esté verificada, una cuenta tiene límites de envío y no aparece en el directorio.":
    "A person on our team reviews every organization or account that asks for verification. We may ask for documents, deny the seal or remove it if the information stops being true or these terms are broken. Until it's verified, an account has sending limits and doesn't appear in the directory.",
  "El sello confirma que revisamos quién está detrás de la cuenta; no es una garantía sobre sus productos, servicios ni lo que promete. Cada organización responde por lo que ofrece.":
    "The seal confirms that we checked who is behind the account; it isn't a guarantee about its products, services or what it promises. Each organization answers for what it offers.",
  "Mensajes a clientes": "Messages to customers",
  "Las organizaciones solo pueden escribir a personas que les dieron autorización o con las que tienen una relación que lo justifique, y deben dejar de hacerlo cuando se lo pidan. También deben cumplir las normas sobre protección de datos, consumo, publicidad y cobranza, incluidos los horarios y la frecuencia de contacto de la Ley 2300 de 2023.":
    "Organizations may only write to people who gave them authorization or with whom they have a relationship that justifies it, and must stop when asked. They must also comply with the rules on data protection, consumer rights, advertising and debt collection, including the contact hours and frequency of Colombia's Ley 2300 de 2023.",
  "Lo que no se permite": "What isn't allowed",
  "En Mensaju no se permite:": "On Mensaju it isn't allowed to:",
  "Enviar mensajes masivos no solicitados o spam.": "Send unsolicited bulk messages or spam.",
  "Hacerse pasar por otra persona u organización.": "Impersonate another person or organization.",
  "Engañar para obtener contraseñas, códigos, datos bancarios o dinero.":
    "Trick people into giving passwords, codes, bank details or money.",
  "Enviar contenido ilegal, que acose, amenace o discrimine, o que involucre a menores de edad de forma sexual.":
    "Send content that is illegal, that harasses, threatens or discriminates, or that involves minors in a sexual way.",
  "Enviar virus, programas maliciosos o enlaces engañosos.":
    "Send viruses, malicious software or deceptive links.",
  "Saltarse los límites, acceder a cuentas ajenas o extraer datos de forma automática sin permiso.":
    "Get around the limits, access other people's accounts or scrape data automatically without permission.",
  "Usar el servicio para algo que infrinja la ley o los derechos de otros.":
    "Use the service for anything that breaks the law or the rights of others.",
  "Tu contenido": "Your content",
  "Lo que escribes y envías es tuyo. Nos das permiso de guardarlo, transmitirlo y mostrarlo a quienes participan en la conversación, solo para prestar el servicio. Si subes stickers, fotos o documentos, declaras que tienes derecho a usarlos.":
    "What you write and send is yours. You give us permission to store it, transmit it and show it to the people in the conversation, only to provide the service. If you upload stickers, photos or documents, you state that you have the right to use them.",
  "No revisamos las conversaciones de forma habitual, pero podemos retirar contenido o suspender cuentas cuando recibamos un reporte o detectemos un uso que incumpla estos términos o la ley.":
    "We don't routinely review conversations, but we may remove content or suspend accounts when we receive a report or detect use that breaks these terms or the law.",
  "Planes y pagos": "Plans and payments",
  "Hay un plan gratis y planes pagos con los límites que se muestran en la página de precios. Las personas no pagan por escribirle a una organización. Los planes pagos se contratan con nuestro equipo, y su precio, facturación y forma de pago se acuerdan por escrito. Si cambiamos los límites o los precios te avisaremos con anticipación; los cambios no afectan lo que ya pagaste.":
    "There's a free plan and paid plans with the limits shown on the pricing page. People don't pay to write to an organization. Paid plans are arranged with our team, and their price, billing and payment method are agreed in writing. If we change the limits or prices we'll let you know in advance; changes don't affect what you've already paid.",
  "Disponibilidad del servicio": "Service availability",
  "Trabajamos para que Mensaju esté siempre disponible, pero puede haber interrupciones por mantenimiento, fallas o causas fuera de nuestro control. Mensaju no reemplaza las líneas de emergencia: en una emergencia llama al 123.":
    "We work to keep Mensaju always available, but there may be interruptions for maintenance, failures or causes beyond our control. Mensaju doesn't replace emergency lines: in an emergency in Colombia, call 123.",
  "Suspensión y cierre": "Suspension and closure",
  "Puedes dejar de usar Mensaju cuando quieras y pedirnos que borremos tus datos escribiendo a {0}. Podemos suspender o cerrar una cuenta que incumpla estos términos, que ponga en riesgo a otras personas o cuando una autoridad lo ordene; cuando sea posible te avisaremos antes y te diremos por qué.":
    "You can stop using Mensaju whenever you want and ask us to delete your data by writing to {0}. We may suspend or close an account that breaks these terms, puts other people at risk or when an authority orders it; when possible we'll let you know beforehand and tell you why.",
  "Mensaju transmite los mensajes, pero no es autor de lo que se dice en ellos: cada persona y cada organización responde por sus mensajes y por los acuerdos que hagan en la conversación. En la medida que la ley lo permita, no respondemos por daños indirectos ni por pérdidas causadas por el mal uso del servicio. Nada en estos términos limita los derechos que te da el Estatuto del Consumidor.":
    "Mensaju transmits messages but isn't the author of what's said in them: each person and each organization answers for their messages and for the agreements they make in the conversation. To the extent the law allows, we aren't liable for indirect damages or for losses caused by misuse of the service. Nothing in these terms limits the rights the Colombian Consumer Statute gives you.",
  "Propiedad intelectual": "Intellectual property",
  "La marca Mensaju, su diseño, su software y sus stickers son nuestros. Puedes usarlos solo dentro del servicio y no puedes copiarlos ni revenderlos sin permiso.":
    "The Mensaju brand, its design, its software and its stickers are ours. You may only use them within the service and may not copy or resell them without permission.",
  "Cambios a estos términos": "Changes to these terms",
  "Si cambiamos estos términos publicaremos la nueva versión aquí, con su fecha, y te avisaremos de los cambios importantes. Si sigues usando Mensaju después, quiere decir que los aceptas.":
    "If we change these terms we'll publish the new version here, with its date, and let you know about important changes. If you keep using Mensaju afterwards, it means you accept them.",
  "Ley aplicable y contacto": "Governing law and contact",
  "Estos términos se rigen por las leyes de Colombia y cualquier controversia se resolverá ante los jueces colombianos. Para preguntas o reclamos escríbenos a {0}.":
    "These terms are governed by the laws of Colombia and any dispute will be settled before Colombian judges. For questions or complaints, write to us at {0}.",
  // Message requests, blocks, reports, webhooks and a customer's own data
  "Cada persona (teléfono o correo) recibe solicitudes nuevas de hasta {0} cuentas distintas al día, hora de Colombia. Pasado eso, empezar otra responde {1}; los mensajes en conversaciones que ya existen no cuentan.":
    "Each person (phone or email) gets new requests from up to {0} different accounts a day, Colombian time. After that, starting another answers {1}; messages in conversations that already exist don't count.",
  "Esa persona ya recibió hoy solicitudes de 2 cuentas distintas. Inténtalo mañana.":
    "That person has already received requests from 2 different accounts today. Try again tomorrow.",
  "Solicitudes y bloqueos":
    "Requests and blocks",
  "El teléfono con el indicativo del país (+57…), el correo o el número de documento. Por documento la persona no recibe aviso y todavía no puede confirmarlo, así que no verá el mensaje: usa el teléfono o el correo.":
    "The phone number with the country code (+57…), the email or the ID number. By ID number the person gets no notice and can't confirm it yet, so they won't see the message: use the phone or the email.",
  "Si tu cuenta le escribe primero a alguien, le llega como solicitud ({0}). Hasta que responda o la acepte, puedes enviarle {1} mensajes en total; el siguiente responde {2}, y no verás si los leyó. La persona también puede bloquear la cuenta ({3}); entonces todo envío, edición, reacción o voto responde {4}.":
    "If your account writes to someone first, it reaches them as a request ({0}). Until they reply or accept it, you can send them {1} messages in total; the next one answers {2}, and you won't see whether they read them. The person can also block the account ({3}); then every send, edit, reaction or vote answers {4}.",
  "{0} indica que el cliente aún no acepta tus mensajes y {1}, que bloqueó la cuenta.":
    "{0} means the customer hasn't accepted your messages yet, and {1} that they blocked the account.",
  "Mensaju le hace un {0} a tu servidor cada vez que pasa algo en las conversaciones de una cuenta. Se configuran en la sección {1} de cada cuenta, con la dirección (https) y los eventos que quieres; ahí ves también las entregas de la última semana y puedes enviar una prueba.":
    "Mensaju makes a {0} to your server every time something happens in an account's conversations. They're set up in the {1} section of each account, with the address (https) and the events you want; there you also see the last week's deliveries and can send a test.",
  "Un mensaje nuevo, del cliente o de tu equipo. Trae el mensaje completo, como en Leer mensajes.":
    "A new message, from the customer or your team. It brings the whole message, as in Read messages.",
  "Un mensaje editado o eliminado para todos, o que ganó la tarjeta de su enlace o la transcripción de su nota de voz.":
    "A message edited or deleted for everyone, or that got its link's card or its voice note's transcript.",
  "Las notas de voz ganan, unos segundos después del envío, {0}: lo que se dice en ellas, en el idioma en que se habla. Llega con un {1}. No siempre está: falta si no se entiende nada, si la nota es muy larga o si el servicio no está disponible.":
    "A few seconds after they are sent, voice notes get {0}: what is said in them, in the language it is spoken. It arrives with a {1}. It isn't always there: it is missing if nothing can be made out, if the note is very long or if the service is unavailable.",
  "El cliente leyó los mensajes de tu cuenta.":
    "The customer read your account's messages.",
  "El cliente aceptó la solicitud, respondiendo o con el botón.":
    "The customer accepted the request, by replying or with the button.",
  "El cliente bloqueó la cuenta.":
    "The customer blocked the account.",
  "El cliente la desbloqueó.":
    "The customer unblocked it.",
  "Lo que recibe tu servidor":
    "What your server receives",
  "¿Me envías la factura?":
    "Can you send me the invoice?",
  "Para saber que viene de Mensaju, calcula el HMAC-SHA256 de {0} con el secreto que te mostramos al crearlo y compáralo con {1}. Rechaza los que tengan un {2} de hace más de 5 minutos.":
    "To know it comes from Mensaju, compute the HMAC-SHA256 of {0} with the secret we showed you when creating it and compare it with {1}. Reject those with a {2} older than 5 minutes.",
  "Responde con un código 2xx en menos de 10 segundos. Si no, lo intentamos hasta 10 veces durante unas 8 horas, cada vez esperando el doble; usa {0} para no procesar dos veces el mismo evento. Si lleva 50 fallos seguidos y más de un día sin responder bien, el webhook se apaga y hay que encenderlo de nuevo.":
    "Answer with a 2xx code within 10 seconds. Otherwise we try up to 10 times over about 8 hours, waiting twice as long each time; use {0} so you don't process the same event twice. After 50 failures in a row and more than a day without a good answer, the webhook turns off and has to be turned on again.",
  "Ya enviaste 3 mensajes a alguien que aún no acepta la solicitud. Espera a que responda.":
    "You already sent 3 messages to someone who hasn't accepted the request yet. Wait for them to reply.",
  // app/login/page.tsx, the one inbox and the review
  "Trae los mensajes más recientes, ordenados del más antiguo al más nuevo. Acepta {0} (de 1 a 100) y {1}, con el {2} de la respuesta anterior. Los que escribió el cliente tienen {3}. Un mensaje puede traer también {4}, {5} o {6}; uno eliminado ya no trae su contenido. Si el texto tiene un enlace, poco después del envío el mensaje gana {7} (título, descripción, sitio y una imagen pequeña), y llega un {8}.":
    "Returns the most recent messages, oldest first. Accepts {0} (1 to 100) and {1}, with the {2} of the previous response. Those the customer wrote have {3}. A message may also carry {4}, {5} or {6}; a deleted one no longer carries its content. If the text has a link, shortly after sending the message gains {7} (title, description, site and a small picture), and a {8} arrives.",
  "Un lugar: {0}, con {1} y {2} opcionales. Va solo, como un sticker.":
    "A place: {0}, with optional {1} and {2}. It goes alone, like a sticker.",
  "Una tarjeta de contacto: {0}, con al menos un teléfono o un correo (hasta 5 de cada uno). Va sola.":
    "A contact card: {0}, with at least one phone or email (up to 5 of each). It goes alone.",
  "Los mensajes de la conversación con fotos o videos ({0}), con documentos ({1}) o con enlaces ({2}), del más reciente al más antiguo, en páginas de {3} con {4} y {5}.":
    "The conversation's messages with photos or videos ({0}), documents ({1}) or links ({2}), newest first, in pages of {3} with {4} and {5}.",
  "{0} es la última vez que el cliente usó Mensaju; no viene si lo oculta. Si el cliente apagó las confirmaciones de lectura, sus mensajes leídos se quedan en {1}.":
    "{0} is the last time the customer used Mensaju; it is missing if they hide it. If the customer turned read receipts off, the messages they read stay {1}.",
  "Alguna etiqueta no existe o es de otra cuenta.":
    "A label doesn't exist or belongs to another account.",
  "Crea ({0}, {1}: gray, red, orange, yellow, green, blue, purple o pink), cambia o borra etiquetas, hasta 20 por cuenta. Borrar una la quita de todas las conversaciones.":
    "Creates ({0}, {1}: gray, red, orange, yellow, green, blue, purple or pink), changes or deletes labels, up to 20 per account. Deleting one removes it from every conversation.",
  "La cuenta llegó a 20 etiquetas, o a 100 respuestas rápidas con too_many_quick_replies.":
    "The account reached 20 labels, or 100 quick replies with too_many_quick_replies.",
  "Las etiquetas de la cuenta, en {0}, con {1}, {2} y {3}.":
    "The account's labels, in {0}, with {1}, {2} and {3}.",
  "Los textos guardados de tu equipo, en {0}, cada uno con {1} y {2}. En el texto, {3} es el nombre del cliente y {4} el de la cuenta: reemplázalos antes de enviar. Con {5} se crean, cambian y borran en {6}, hasta 100.":
    "Your team's saved texts, in {0}, each with {1} and {2}. In the text, {3} is the customer's name and {4} the account's: replace them before sending. With {5} they are created, changed and deleted at {6}, up to 100.",
  "Reemplaza las etiquetas de una conversación por las de {0}; una lista vacía las quita todas. Responde la conversación.":
    "Replaces a conversation's labels with those in {0}; an empty list removes them all. Answers with the conversation.",
  "Tu equipo cambió las etiquetas de una conversación. Trae todas las que quedaron en {0}.":
    "Your team changed a conversation's labels. Brings all the ones it has now in {0}.",
  "Tu equipo ordena las conversaciones con etiquetas. El cliente nunca las ve. Cada conversación trae las suyas en {0}, y {1} filtra la lista por una.":
    "Your team sorts conversations with labels. The customer never sees them. Each conversation brings its own in {0}, and {1} filters the list by one.",
  "Llegadas por el enlace": "Arrivals through the link",
  "El enlace público de la cuenta puede dejar un mensaje escrito con {0} y llevar las UTM de una campaña ({1}, {2}, {3}, {4}, {5}). Cada vez que alguien abre la conversación desde él, Mensaju lo guarda con lo que traía el enlace.":
    "The account's public link can leave a message written with {0} and carry a campaign's UTMs ({1}, {2}, {3}, {4}, {5}). Each time someone opens the conversation from it, Mensaju saves it with what the link carried.",
  "Las llegadas, de la más reciente a la más antigua, en {0}: cada una con {1}, {2}, el enlace abierto en {3}, el mensaje que dejaba escrito en {4} (el cliente pudo cambiarlo o no enviarlo) y {5}. Filtra con {6}, {7}, {8} y {9}/{10} (ISO 8601). Llegan de a 50; {11} trae las anteriores. Si la misma persona vuelve a abrir el mismo enlace en media hora, cuenta como una sola.":
    "The arrivals, newest first, in {0}: each with {1}, {2}, the link opened in {3}, the message it left written in {4} (the customer may have changed it or not sent it) and {5}. Filter with {6}, {7}, {8} and {9}/{10} (ISO 8601). They come 50 at a time; {11} brings the earlier ones. If the same person opens the same link again within half an hour, it counts as one.",
  "Alguien abrió la conversación desde el enlace de la cuenta. Trae la llegada, como en {0}.":
    "Someone opened the conversation from the account's link. Carries the arrival, as in {0}.",
  "Lo que la cuenta responde sola cuando un cliente escribe: {0}, para quien escribe por primera vez o después de 14 días; {1}, fuera de {2}, como mucho una vez cada 12 horas por conversación. Sin horario, la ausencia sale siempre. Estos mensajes no cuentan en el plan y llegan con {3}.":
    "What the account answers on its own when a customer writes: {0}, for whoever writes for the first time or after 14 days; {1}, outside {2}, at most once every 12 hours per conversation. With no hours, the away message always goes out. These messages don't count toward the plan and arrive with {3}.",
  "Cambia lo que envíes; lo demás se queda como estaba. Las horas van en la zona horaria de la cuenta y el día 0 es domingo.":
    "Changes what you send; the rest stays as it was. Hours are in the account's time zone and day 0 is Sunday.",
  "Esa opción no existe en ese mensaje.":
    "That option doesn't exist in that message.",
  "La encuesta solo admite una opción.":
    "The poll only allows one option.",
  "Las encuestas no se reenvían.":
    "Polls can't be forwarded.",
  "Botones o una lista bajo {0}, para que el cliente toque una opción: {1} (hasta 3) o {2} (hasta 10, con {3} y {4} opcional, y {5}, el texto del botón que la abre). Títulos de hasta 24 caracteres; si no das {6}, son 1, 2, 3… Su respuesta llega como un mensaje con el título y {7}.":
    "Buttons or a list under {0}, for the customer to tap an option: {1} (up to 3) or {2} (up to 10, with {3} and an optional {4}, and {5}, the text of the button that opens it). Titles up to 24 characters; without {6} they are 1, 2, 3… Their answer arrives as a message with the title and {7}.",
  "Una encuesta: {0}, de 2 a 12 opciones. Va sola. Las opciones se numeran 1, 2, 3… y los votos llegan en {1}.":
    "A poll: {0}, with 2 to 12 options. It goes alone. Options are numbered 1, 2, 3… and votes arrive in {1}.",
  "Vota en una encuesta por la cuenta: {0} con los ids de las opciones (una sola si no es {1}); una lista vacía quita el voto. Responde {2}, con los votos de ambas partes en {3}.":
    "Votes in a poll for the account: {0} with the option ids (only one unless {1}); an empty list takes the vote back. Answers {2}, with both sides' votes in {3}.",
  "Alguien votó o quitó su voto en una encuesta. Trae {0}, {1} ({2} o {3}) y {4}, vacío si lo quitó.":
    "Someone voted or took back their vote in a poll. Brings {0}, {1} ({2} or {3}) and {4}, empty if taken back.",
  "Mensajes programados":
    "Scheduled messages",
  "Deja un texto para que salga solo más tarde: {0} y {1}, de un minuto a 90 días. Cuando sale, cuenta en el plan, llega como cualquier mensaje y avisa con {2}; si la clave ya no puede enviar, queda con {3} y su {4}. Hasta 20 esperando por conversación.":
    "Leaves a text to go out on its own later: {0} and {1}, from one minute to 90 days. When it goes out it counts toward the plan, arrives like any message and is announced with {2}; if the key can no longer send, it stays with {3} and its {4}. Up to 20 waiting per conversation.",
  "Los que esperan, el más próximo primero, y los que fallaron en la última semana, en {0}.":
    "Those waiting, soonest first, and those that failed in the last week, in {0}.",
  "Cancela uno que aún no ha salido.":
    "Cancels one that hasn't gone out yet.",
  "Ids de conversaciones de la cuenta, hasta 1000.":
    "Ids of the account's conversations, up to 1000.",
  "Hasta 1000 personas como {0}, con {1} {2}, {3} o {4}, como en POST /messages.":
    "Up to 1000 people as {0}, with {1} {2}, {3} or {4}, as in POST /messages.",
  "Con {0}, la respuesta trae {1}: las que aún no tienen conversación con la cuenta, tal como las enviaste. Las demás sí se agregaron.":
    "With {0}, the response brings {1}: those who don't have a conversation with the account yet, as you sent them. The rest were added.",
  "Una lista junta clientes de la cuenta para enviarles el mismo mensaje. Cada uno lo recibe en su propia conversación, sin ver a los demás, y cuenta en el plan como un mensaje por persona. Las personas de una lista se dan por el id de su conversación con la cuenta o por su teléfono, correo o documento. Solo entra quien ya tiene una conversación con la cuenta: a quien aún no, escríbele primero con POST /messages.":
    "A list gathers customers of the account to send them the same message. Each one gets it in their own conversation, without seeing the others, and it counts in the plan as one message per person. People in a list are given by the id of their conversation with the account or by their phone, email or ID document. Only those who already have a conversation with the account get in: write to anyone who doesn't yet with POST /messages first.",
  "Las listas de la cuenta, en {0}, con {1}, {2} y {3}; y en {4}, cuántas personas puede tener cada lista según el plan.":
    "The account's lists, in {0}, with {1}, {2} and {3}; and in {4}, how many people each list can have under the plan.",
  "Crea una lista con {0} (hasta 80 caracteres) y, si quieres, sus personas en {1} o {2}. La cuenta puede tener hasta 50. Responde 201 con la lista en {3}. Crearla no le escribe a nadie.":
    "Creates a list with {0} (up to 80 characters) and, if you like, its people in {1} or {2}. The account can have up to 50. Answers 201 with the list in {3}. Creating it writes to no one.",
  "La lista en {0} y sus personas en {1}, cada una como su conversación en {2}, en el orden en que se agregaron.":
    "The list in {0} and its people in {1}, each as their conversation in {2}, in the order they were added.",
  "Cambia {0}, o reemplaza todas sus personas con {1}.":
    "Changes {0}, or replaces all its people with {1}.",
  "Agrega personas por {0}, por {1} o por ambos. Quien ya estaba no se repite. Si la lista pasaría el máximo del plan, no cambia nada.":
    "Adds people by {0}, by {1} or both. Whoever was already in it isn't repeated. If the list would go over the plan's maximum, nothing changes.",
  "Quita personas por {0}, por {1} o por ambos; quien no estaba se ignora. Para quitar a una sola también sirve {2}. Su conversación con la cuenta no cambia.":
    "Removes people by {0}, by {1} or both; whoever wasn't in it is ignored. To remove just one, {2} works too. Their conversation with the account doesn't change.",
  "Dice quiénes de estas personas ya tienen conversación con la cuenta, sin cambiar ninguna lista: sirve para revisar una lista importada antes de guardarla. Recibe {0} (hasta 3000, varias formas de nombrar a una misma persona valen) y responde {1}, sus conversaciones sin repetir, y {2}.":
    "Tells which of these people already have a conversation with the account, without changing any list: useful to check an imported list before saving it. Takes {0} (up to 3000; several ways of naming the same person are fine) and returns {1}, their conversations without repeats, and {2}.",
  "Elimina la lista. Las conversaciones y los mensajes que ya se enviaron no cambian.":
    "Deletes the list. The conversations and the messages already sent don't change.",
  "Envía {0} o {1} a todas las personas de la lista, con un {2} tuyo: repetirlo con el mismo solo le escribe a quienes faltaron. Responde {3}, cuántos lo recibieron, y {4}, a quiénes no y por qué. Si se acaba el cupo del plan, se detiene. Por la API no se envían archivos a una lista.":
    "Sends {0} or {1} to everyone in the list, with a {2} of your own: repeating it with the same one only writes to those who were missed. Answers {3}, how many got it, and {4}, who didn't and why. If the plan's allowance runs out, it stops. Files can't be sent to a list through the API.",
  "Alguna conversación no es de la cuenta de la lista.":
    "A conversation is not of the list's account.",
  "La lista no tiene a nadie.":
    "The list has no one in it.",
  "La lista pasaría las personas que permite el plan, que vienen en {0}.":
    "The list would go over the people the plan allows, given in {0}.",
  "La cuenta ya tiene 50 listas de difusión.":
    "The account already has 50 broadcast lists.",
  "Ese tiempo no es uno de los permitidos.":
    "That time is not one of the allowed ones.",
  "Ver una vez va con una sola foto o video, sin texto.":
    "View once goes with a single photo or video, without text.",
  "Con {0} y una sola foto o video, sin texto: el cliente lo puede abrir una vez y luego se borra. Ese archivo nunca viene en {1}; el mensaje trae {2}, con {3} cuando ya lo abrió. Lo que el cliente envía así solo se abre en la app.":
    "With {0} and a single photo or video, without text: the customer can open it once and then it is deleted. That file never comes in {1}; the message brings {2}, with {3} once it was opened. What the customer sends this way only opens in the app.",
  "Activa los mensajes temporales con {0} en 86400000 (24 horas), 604800000 (7 días) o 7776000000 (90 días), o los apaga con {1}. El cliente también puede. Los mensajes enviados desde entonces traen {2} y se borran, con sus archivos, a esa hora: guarda en tu servidor lo que necesites antes.":
    "Turns disappearing messages on with {0} at 86400000 (24 hours), 604800000 (7 days) or 7776000000 (90 days), or off with {1}. The customer can too. Messages sent from then on bring {2} and are deleted, with their files, at that time: keep what you need on your server before.",
  "Alguno de los dos activó o apagó los mensajes temporales. Trae {0} ({1} si se apagaron) y {2}.":
    "One of the two turned disappearing messages on or off. Brings {0} ({1} if turned off) and {2}.",
  "Alguien del equipo dejó una nota interna. Trae la nota, con {0}.":
    "Someone on the team left an internal note. Brings the note, with {0}.",
  "Alguna de las personas mencionadas no lee esa conversación.":
    "One of the people mentioned doesn't read that conversation.",
  "Borra una nota; solo quien la escribió.":
    "Deletes a note; only whoever wrote it.",
  "Deja una nota con {0}, firmada con el nombre de la clave. En {1} van los ids de quienes deben recibir un aviso, de {2}; avisa también con {3}.":
    "Leaves a note with {0}, signed with the key's name. {1} holds the ids of those who should be notified, from {2}; it is also announced with {3}.",
  "Las notas que el equipo deja en una conversación para sí mismo: el cliente nunca las ve. Llegan de a 50, de la más antigua a la más reciente; {0} trae las anteriores.":
    "The notes the team leaves in a conversation for itself: the customer never sees them. They come 50 at a time, oldest to newest; {0} brings the earlier ones.",
  "Notas internas":
    "Internal notes",
  "Quiénes del equipo leen la conversación, en {0}: a ellos se les puede mencionar.":
    "Who on the team reads the conversation, in {0}: they can be mentioned.",
  // components/ChangePhone.tsx, components/PhoneQr.tsx, app/qr
  "Escanéalo desde la app": "Scan it from the app",
  "Este código sirve para entrar a la app de Mensaju. Ábrela en tu celular, toca «Entrar con código QR» y escanéalo desde ahí.": "This code signs you in to the Mensaju app. Open it on your phone, tap “Sign in with QR code” and scan it from there.",
  "Entrar desde este navegador": "Sign in from this browser",
  // Single words of app/page.tsx and components/ApiDocs.tsx
  Citas: "Appointments",
  Cobros: "Billing",
  Consultas: "Questions",
  Secretaría: "Front office",
  Archivos: "Files",
  Límites: "Limits",
  Errores: "Errors",
  Contenido: "Contents",
  Petición: "Request",
  Campo: "Field",
  Parámetro: "Parameter",
  Error: "Error",
  Responsabilidad: "Liability",
  // app/compare/[app]/page.tsx, lib/comparisons.ts, app/page.tsx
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
  "Demasiadas búsquedas en toda la bandeja: hasta 30 por minuto.": "Too many searches of the whole inbox: up to 30 a minute.",
  "El nombre o el enlace coincide con una marca conocida o una palabra ofensiva: pídelo desde el panel, donde lo aprueba el equipo de Mensaju.": "The name or link matches a well-known brand or an offensive word: ask for it from the panel, where the Mensaju team approves it.",
  "Encuentra una organización verificada y escríbele.": "Find a verified organization and write to it.",
};
