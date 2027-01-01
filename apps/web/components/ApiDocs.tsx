import type { Text } from "../lib/i18n";
import { getT } from "../lib/i18nServer";
import Link from "next/link";
import { CodeBlock } from "./CodeBlock";
import { Fields } from "./settings/Fields";
import { McpGuide } from "./settings/McpGuide";

const SECTIONS: [id: string, label: Text][] = [
  ["empezar", "Primer mensaje"],
  ["claves", "Claves y permisos"],
  ["enviar", "Enviar mensajes"],
  ["conversaciones", "Conversaciones"],
  ["mensajes", "Leer mensajes"],
  ["broadcast-lists", "Listas de difusión"],
  ["stickers", "Stickers"],
  ["archivos", "Archivos"],
  ["perfil", "Perfil de la cuenta"],
  ["webhooks", "Webhooks"],
  ["mcp", "IA y MCP"],
  ["limites", "Límites"],
  ["errores", "Errores"],
];

async function Endpoint({ method, path, needs }: { method: string; path: string; needs: string }) {
  const t = await getT();
  return (
    <h3 className="ruta">
      <span className="badge">{method}</span> <code>{path}</code>
      <small className="muted">{t("Permiso: {0}", needs)}</small>
    </h3>
  );
}

/**
 * The API documentation, public at /docs and nowhere else, written by hand: update it whenever a route usable
 * with an API token changes. Its links go to the panel and the plans. A server component: its texts never
 * reach the browser; only the code blocks' copy buttons (CodeBlock) and the MCP guide are client ones.
 */
export async function ApiDocs() {
  const t = await getT();
  const panel = "/panel";
  return (
    <div className="docs">
      <section>
        <h1>{t("Documentación de la API")}</h1>
        <p className="muted">{t("Envía y lee los mensajes de una cuenta desde tu propio servidor.")}</p>
        <nav className="indice" aria-label={t("Contenido")}>
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`}>
              {t(label)}
            </a>
          ))}
        </nav>
      </section>
      <section id="empezar">
        <h2>{t("Primer mensaje")}</h2>
        <p>
          {t.rich(
            "En {0}, abre la configuración de la cuenta que va a escribir. Crea una clave en {1} con el permiso «Enviar mensajes» y úsala así:",
            <Link href={panel}>{t("Cuentas")}</Link>,
            <strong>{t("Claves de API")}</strong>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl -X POST {API}/messages \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "customer": { "type": "phone", "value": "+573001234567", "name": "Laura Gómez" },
    "text": "${t("Hola, Laura. Tu pedido ya salió.")}"
  }'`}</CodeBlock>
        <p>
          {t(
            "Si no había una conversación con esa persona, se crea. Si nunca ha entrado, le avisamos por SMS o correo que tiene un mensaje.",
          )}
        </p>
      </section>

      <section id="claves">
        <h2>{t("Claves y permisos")}</h2>
        <p>
          {t.rich(
            "Envía la clave en cada petición, en el encabezado {0}. Cada clave pertenece a una sola cuenta: escribe como esa cuenta y solo ve sus conversaciones.",
            <code>Authorization: Bearer snd_…</code>,
          )}
        </p>
        <Fields
          title={t("Permiso")}
          rows={[
            [
              "messages:read",
              t("Leer mensajes: ver conversaciones y mensajes, descargar sus archivos y marcarlos como leídos."),
            ],
            [
              "messages:send",
              t(
                "Enviar mensajes: escribir, editar, eliminar, reenviar, reaccionar, subir archivos y ponerle nombre a un cliente.",
              ),
            ],
            [
              "profile:write",
              t("Editar el perfil: el nombre, la descripción, la foto, el enlace y los demás datos que ven tus clientes."),
            ],
          ]}
        />
        <p className="nota">
          {t(
            "Guarda la clave solo en tu servidor. Quien la tenga puede escribir como tu cuenta. Si se filtra, revócala en la configuración y deja de funcionar de inmediato.",
          )}
        </p>
      </section>

      <section id="enviar">
        <h2>{t("Enviar mensajes")}</h2>
        <Endpoint method="POST" path="/messages" needs="messages:send" />
        <p>{t.rich("Di a quién le escribes con {0} o con {1}.", <code>customer</code>, <code>conversationId</code>)}</p>
        <Fields
          title={t("Campo")}
          rows={[
            [
              "customer.type",
              <>
                {t.rich(
                  "Cómo lo identificas: {0}, {1} o {2} (documento).",
                  <code>phone</code>,
                  <code>email</code>,
                  <code>govId</code>,
                )}
              </>,
            ],
            [
              "customer.value",
              t(
                "El teléfono con el indicativo del país (+57…), el correo o el número de documento. Por documento la persona no recibe aviso y todavía no puede confirmarlo, así que no verá el mensaje: usa el teléfono o el correo.",
              ),
            ],
            [
              "customer.name",
              t("Opcional. Cómo lo llama tu equipo; el cliente no lo ve. Reemplaza el nombre anterior."),
            ],
            [
              "customer.externalId",
              <>
                {t.rich(
                  "Opcional. El identificador que tu organización le da a este contacto (código de cliente, número de afiliado…), de hasta 64 caracteres; el cliente no lo ve. Es único en la cuenta: si otro contacto ya lo tiene, responde {0} y no se envía nada.",
                  <code>409 external_id_taken</code>,
                )}
              </>,
            ],
            ["conversationId", t("Para responder en una conversación que ya existe.")],
            ["text", t("El mensaje, de hasta 4096 caracteres. Es opcional si envías archivos.")],
            [
              "attachments",
              <>
                {t.rich(
                  "Hasta 10 archivos, solo con {0}. Mira {1}.",
                  <code>conversationId</code>,
                  <a href="#archivos">{t("Archivos")}</a>,
                )}
              </>,
            ],
            [
              "stickerId",
              <>
                {t.rich(
                  "Un sticker. Va solo, sin {0} ni {1}. Mira {2}.",
                  <code>text</code>,
                  <code>attachments</code>,
                  <a href="#stickers">{t("Stickers")}</a>,
                )}
              </>,
            ],
            [
              "klipy",
              <>
                {t.rich("Un GIF o sticker de KLIPY, solo como un sticker. Mira {0}.", <a href="#gifs">{t("GIFs de KLIPY")}</a>)}
              </>,
            ],
            [
              "location",
              <>
                {t.rich(
                  "Un lugar: {0}, con {1} y {2} opcionales. Va solo, como un sticker.",
                  <code>{`{ "latitude": 4.65, "longitude": -74.05 }`}</code>,
                  <code>name</code>,
                  <code>address</code>,
                )}
              </>,
            ],
            [
              "contact",
              <>
                {t.rich(
                  "Una tarjeta de contacto: {0}, con al menos un teléfono o un correo (hasta 5 de cada uno). Va sola.",
                  <code>{`{ "name": "Ana", "phones": ["+57 300 123 4567"], "emails": [] }`}</code>,
                )}
              </>,
            ],
            [
              "interactive",
              <>
                {t.rich(
                  "Botones o una lista bajo {0}, para que el cliente toque una opción: {1} (hasta 3) o {2} (hasta 10, con {3} y {4} opcional, y {5}, el texto del botón que la abre). Títulos de hasta 24 caracteres; si no das {6}, son 1, 2, 3… Su respuesta llega como un mensaje con el título y {7}.",
                  <code>text</code>,
                  <code>{`{ "type": "buttons", "options": [{ "id": "si", "title": "Sí" }] }`}</code>,
                  <code>{`"type": "list"`}</code>,
                  <code>title</code>,
                  <code>description</code>,
                  <code>button</code>,
                  <code>id</code>,
                  <code>interactiveReply.optionId</code>,
                )}
              </>,
            ],
            [
              "viewOnce",
              <>
                {t.rich(
                  "Con {0} y una sola foto o video, sin texto: el cliente lo puede abrir una vez y luego se borra. Ese archivo nunca viene en {1}; el mensaje trae {2}, con {3} cuando ya lo abrió. Lo que el cliente envía así solo se abre en la app.",
                  <code>true</code>,
                  <code>attachments</code>,
                  <code>viewOnce</code>,
                  <code>viewedAt</code>,
                )}
              </>,
            ],
            [
              "poll",
              <>
                {t.rich(
                  "Una encuesta: {0}, de 2 a 12 opciones. Va sola. Las opciones se numeran 1, 2, 3… y los votos llegan en {1}.",
                  <code>{`{ "question": "¿Qué día?", "options": ["Lunes", "Martes"], "multiple": false }`}</code>,
                  <code>poll.votes</code>,
                )}
              </>,
            ],
            ["replyToId", t("Opcional. El mensaje de esa conversación al que respondes; se muestra citado.")],
            [
              "clientId",
              t(
                "Opcional. Un identificador tuyo, distinto para cada mensaje, de hasta 64 caracteres. Si repites la petición con el mismo, recibes el mensaje que ya se envió (con código 200) en vez de un duplicado.",
              ),
            ],
          ]}
        />
        <CodeBlock label={t("Respuesta 201")}>{`
{
  "message": {
    "id": "66f1c0a2e4b0a1b2c3d4e5f6",
    "conversationId": "66f1c0a2e4b0a1b2c3d4e5f0",
    "accountId": "66f1b000e4b0a1b2c3d4e5aa",
    "senderType": "agent",
    "senderId": "66f1b111e4b0a1b2c3d4e5bb",
    "viaApiToken": true,
    "text": "${t("Hola, Laura. Tu pedido ya salió.")}",
    "attachments": [],
    "status": "sent",
    "createdAt": "2026-01-15T14:03:22.000Z"
  }
}`}</CodeBlock>
        <p>
          {t.rich(
            "{0} pasa de {1} a {2} y a {3} cuando el cliente lo recibe y lo lee.",
            <code>status</code>,
            <code>sent</code>,
            <code>delivered</code>,
            <code>read</code>,
          )}
        </p>
        <h3>{t("Solicitudes y bloqueos")}</h3>
        <p>
          {t.rich(
            "Si tu cuenta le escribe primero a alguien, le llega como solicitud ({0}). Hasta que responda o la acepte, puedes enviarle {1} mensajes en total; el siguiente responde {2}, y no verás si los leyó. La persona también puede bloquear la cuenta ({3}); entonces todo envío, edición, reacción o voto responde {4}.",
            <code>requestPending: true</code>,
            3,
            <code>409 request_pending</code>,
            <code>blocked: true</code>,
            <code>403 blocked_by_customer</code>,
          )}
        </p>
        <p>
          {t.rich(
            "Cada persona (teléfono o correo) recibe solicitudes nuevas de hasta {0} cuentas distintas al día, hora de Colombia. Pasado eso, empezar otra responde {1}; los mensajes en conversaciones que ya existen no cuentan.",
            2,
            <code>429 customer_requests_exceeded</code>,
          )}
        </p>
      </section>

      <section id="conversaciones">
        <h2>{t("Conversaciones")}</h2>
        <Endpoint method="GET" path="/conversations" needs="messages:read" />
        <p>{t("Las conversaciones de la cuenta, con la más reciente primero.")}</p>
        <Fields
          title={t("Parámetro")}
          rows={[
            [
              "q",
              t(
                "Busca por nombre del cliente, teléfono o texto de los mensajes. No distingue mayúsculas ni tildes. Usa de 2 a 100 caracteres y, para un teléfono, al menos sus últimos 7 números. Hasta 30 búsquedas por minuto.",
              ),
            ],
            [
              "externalId",
              t(
                "Trae solo el contacto que tiene ese identificador de tu organización, exacto. Así encuentras la conversación para responder con su conversationId.",
              ),
            ],
            ["limit", t("Cuántas traer, de 1 a 100. Si no lo envías, son 50.")],
            [
              "before",
              <>{t.rich("El {0} de la respuesta anterior, para traer las que siguen.", <code>nextCursor</code>)}</>,
            ],
          ]}
        />
        <CodeBlock label={t("Petición")}>{`
curl -G {API}/conversations \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  --data-urlencode "q=factura"`}</CodeBlock>
        <CodeBlock label={t("Respuesta 200")}>{`
{
  "conversations": [
    {
      "id": "66f1c0a2e4b0a1b2c3d4e5f0",
      "accountId": "66f1b000e4b0a1b2c3d4e5aa",
      "accountName": "Soporte",
      "customerId": "66f1bfffe4b0a1b2c3d4e5cc",
      "customerName": "Laura Gómez",
      "customerProfileName": "Laura M. Gómez",
      "customerPhone": "+573001234567",
      "externalId": "C-10045",
      "lastMessageAt": "2026-01-15T14:05:10.000Z",
      "lastMessagePreview": "¡Gracias!",
      "matchedText": "¿Me envías la factura?",
      "lastMessage": { "senderType": "customer", "status": "delivered" },
      "unreadCount": 1,
      "createdAt": "2026-01-15T14:03:22.000Z"
    }
  ],
  "nextCursor": "2026-01-15T14:05:10.000Z"
}`}</CodeBlock>
        <p>
          {t.rich(
            "{0} solo viene cuando la búsqueda coincide con un mensaje, y {1} solo cuando hay más resultados. {2} dice quién escribió de último y si ya se leyó.",
            <code>matchedText</code>,
            <code>nextCursor</code>,
            <code>lastMessage</code>,
          )}{" "}
          {t.rich(
            "{0} indica que el cliente aún no acepta tus mensajes y {1}, que bloqueó la cuenta.",
            <code>requestPending</code>,
            <code>blocked</code>,
          )}{" "}
          {t.rich(
            "{0} es el nombre que le puso tu equipo al cliente, {1} el que el cliente tiene en su perfil y {2} el teléfono al que tu equipo le escribió en esa conversación; cada uno solo viene si existe.",
            <code>customerName</code>,
            <code>customerProfileName</code>,
            <code>customerPhone</code>,
          )}{" "}
          {t.rich(
            "{0} es el identificador que tu organización le dio al contacto; la búsqueda con {1} también lo encuentra, completo.",
            <code>externalId</code>,
            <code>q</code>,
          )}{" "}
          {t.rich(
            "{0} es la última vez que el cliente usó Mensaju; no viene si lo oculta. Si el cliente apagó las confirmaciones de lectura, sus mensajes leídos se quedan en {1}.",
            <code>customerLastSeenAt</code>,
            <code>delivered</code>,
          )}
        </p>

        <Endpoint method="GET" path="/conversations/:id" needs="messages:read" />
        <p>{t.rich("Una sola conversación, dentro de {0}.", <code>conversation</code>)}</p>

        <Endpoint method="PATCH" path="/conversations/:id" needs="messages:send" />
        <p>
          {t.rich(
            "Cambia el nombre del cliente ({0}) o el identificador que le da tu organización ({1}); envía uno o los dos, y {2} para quitarlo. Si otro contacto de la cuenta ya tiene ese identificador, responde {3}.",
            <code>customerName</code>,
            <code>externalId</code>,
            <code>null</code>,
            <code>409 external_id_taken</code>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl -X PATCH {API}/conversations/66f1c0a2e4b0a1b2c3d4e5f0 \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "customerName": "Laura Gómez", "externalId": "C-10045" }'`}</CodeBlock>

        <Endpoint method="PUT" path="/conversations/:id/disappearing" needs="messages:send" />
        <p>
          {t.rich(
            "Activa los mensajes temporales con {0} en 86400000 (24 horas), 604800000 (7 días) o 7776000000 (90 días), o los apaga con {1}. El cliente también puede. Los mensajes enviados desde entonces traen {2} y se borran, con sus archivos, a esa hora: guarda en tu servidor lo que necesites antes.",
            <code>afterMs</code>,
            <code>null</code>,
            <code>expiresAt</code>,
          )}
        </p>

        <h3 id="notas">{t("Notas internas")}</h3>
        <Endpoint method="GET" path="/conversations/:id/notes" needs="messages:read" />
        <p>
          {t.rich(
            "Las notas que el equipo deja en una conversación para sí mismo: el cliente nunca las ve. Llegan de a 50, de la más antigua a la más reciente; {0} trae las anteriores.",
            <code>?before=nextCursor</code>,
          )}
        </p>
        <Endpoint method="POST" path="/conversations/:id/notes" needs="messages:read" />
        <p>
          {t.rich(
            "Deja una nota con {0}, firmada con el nombre de la clave. En {1} van los ids de quienes deben recibir un aviso, de {2}; avisa también con {3}.",
            <code>text</code>,
            <code>mentions</code>,
            <code>GET /conversations/:id/team</code>,
            <code>note.created</code>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl -X POST {API}/conversations/66f1c0a2e4b0a1b2c3d4e5f0/notes \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "text": "Ya le enviamos el reembolso.", "mentions": ["66f1c0a2e4b0a1b2c3d4e5f9"] }'`}</CodeBlock>
        <Endpoint method="GET" path="/conversations/:id/team" needs="messages:read" />
        <p>{t.rich("Quiénes del equipo leen la conversación, en {0}: a ellos se les puede mencionar.", <code>members</code>)}</p>
        <Endpoint method="DELETE" path="/notes/:id" needs="messages:read" />
        <p>{t("Borra una nota; solo quien la escribió.")}</p>

        <h3 id="link-visits">{t("Llegadas por el enlace")}</h3>
        <p>
          {t.rich(
            "El enlace público de la cuenta puede dejar un mensaje escrito con {0} y llevar las UTM de una campaña ({1}, {2}, {3}, {4}, {5}). Cada vez que alguien abre la conversación desde él, Mensaju lo guarda con lo que traía el enlace.",
            <code>?text=</code>,
            <code>utm_source</code>,
            <code>utm_medium</code>,
            <code>utm_campaign</code>,
            <code>utm_term</code>,
            <code>utm_content</code>,
          )}
        </p>
        <CodeBlock label={t("Enlace")}>{`
https://mensaju.com/m/tu-cuenta?text=Hola%2C%20quiero%20el%20plan%20anual&utm_source=instagram&utm_medium=anuncio&utm_campaign=navidad`}</CodeBlock>
        <Endpoint method="GET" path="/link-visits" needs="messages:read" />
        <p>
          {t.rich(
            "Las llegadas, de la más reciente a la más antigua, en {0}: cada una con {1}, {2}, el enlace abierto en {3}, el mensaje que dejaba escrito en {4} (el cliente pudo cambiarlo o no enviarlo) y {5}. Filtra con {6}, {7}, {8} y {9}/{10} (ISO 8601). Llegan de a 50; {11} trae las anteriores. Si la misma persona vuelve a abrir el mismo enlace en media hora, cuenta como una sola.",
            <code>visits</code>,
            <code>conversationId</code>,
            <code>customerId</code>,
            <code>link</code>,
            <code>text</code>,
            <code>utm</code>,
            <code>conversationId</code>,
            <code>utm_source</code>,
            <code>utm_campaign</code>,
            <code>since</code>,
            <code>until</code>,
            <code>?before=nextCursor</code>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl "{API}/link-visits?utm_campaign=navidad" \\
  -H "Authorization: Bearer $MENSAJU_API_KEY"`}</CodeBlock>
        <CodeBlock label={t("Respuesta 200")}>{`
{
  "visits": [
    {
      "id": "6760a1b2c3d4e5f6a7b8c9d0",
      "accountId": "66f1c0a2e4b0a1b2c3d4e5f6",
      "conversationId": "66f1c0a2e4b0a1b2c3d4e5f0",
      "customerId": "66f1c0a2e4b0a1b2c3d4e5f7",
      "link": "tu-cuenta",
      "text": "Hola, quiero el plan anual",
      "utm": { "source": "instagram", "medium": "anuncio", "campaign": "navidad" },
      "createdAt": "2026-12-17T15:04:05.000Z"
    }
  ]
}`}</CodeBlock>

        <h3 id="etiquetas">{t("Etiquetas")}</h3>
        <p>
          {t.rich(
            "Tu equipo ordena las conversaciones con etiquetas. El cliente nunca las ve. Cada conversación trae las suyas en {0}, y {1} filtra la lista por una.",
            <code>labelIds</code>,
            <code>GET /conversations?labelId=…</code>,
          )}
        </p>
        <Endpoint method="GET" path="/labels" needs="messages:read" />
        <p>{t.rich("Las etiquetas de la cuenta, en {0}, con {1}, {2} y {3}.", <code>labels</code>, <code>id</code>, <code>name</code>, <code>color</code>)}</p>
        <Endpoint method="PUT" path="/conversations/:id/labels" needs="messages:send" />
        <p>
          {t.rich(
            "Reemplaza las etiquetas de una conversación por las de {0}; una lista vacía las quita todas. Responde la conversación.",
            <code>labelIds</code>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl -X PUT {API}/conversations/66f1c0a2e4b0a1b2c3d4e5f0/labels \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "labelIds": ["66f1c9d0e4b0a1b2c3d4e600"] }'`}</CodeBlock>
        <Endpoint method="POST, PATCH, DELETE" path="/labels" needs="profile:write" />
        <p>
          {t.rich(
            "Crea ({0}, {1}: gray, red, orange, yellow, green, blue, purple o pink), cambia o borra etiquetas, hasta 20 por cuenta. Borrar una la quita de todas las conversaciones.",
            <code>name</code>,
            <code>color</code>,
          )}
        </p>

        <h3 id="respuestas-rapidas">{t("Respuestas rápidas")}</h3>
        <Endpoint method="GET" path="/quick-replies" needs="messages:send" />
        <p>
          {t.rich(
            "Los textos guardados de tu equipo, en {0}, cada uno con {1} y {2}. En el texto, {3} es el nombre del cliente y {4} el de la cuenta: reemplázalos antes de enviar. Con {5} se crean, cambian y borran en {6}, hasta 100.",
            <code>quickReplies</code>,
            <code>shortcut</code>,
            <code>text</code>,
            <code>{"{nombre}"}</code>,
            <code>{"{cuenta}"}</code>,
            <code>profile:write</code>,
            <code>POST, PATCH, DELETE /quick-replies</code>,
          )}
        </p>
      </section>

      <section id="mensajes">
        <h2>{t("Leer mensajes")}</h2>
        <Endpoint method="GET" path="/conversations/:id/messages" needs="messages:read" />
        <p>
          {t.rich(
            "Trae los mensajes más recientes, ordenados del más antiguo al más nuevo. Acepta {0} (de 1 a 100) y {1}, con el {2} de la respuesta anterior. Los que escribió el cliente tienen {3}. Un mensaje puede traer también {4}, {5} o {6}; uno eliminado ya no trae su contenido. Si el texto tiene un enlace, poco después del envío el mensaje gana {7} (título, descripción, sitio y una imagen pequeña), y llega un {8}.",
            <code>limit</code>,
            <code>before</code>,
            <code>nextCursor</code>,
            <code>senderType: "customer"</code>,
            <code>editedAt</code>,
            <code>forwarded</code>,
            <code>deletedAt</code>,
            <code>linkPreview</code>,
            <code>message.updated</code>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl "{API}/conversations/66f1c0a2e4b0a1b2c3d4e5f0/messages?limit=20" \\
  -H "Authorization: Bearer $MENSAJU_API_KEY"`}</CodeBlock>

        <Endpoint method="GET" path="/conversations/:id/messages/search?q=…" needs="messages:read" />
        <p>
          {t.rich(
            "Busca un texto en la conversación, sin distinguir mayúsculas ni tildes. Responde con {0}, del más reciente al más antiguo: {1}, {2}, {3} y {4}.",
            <code>matches</code>,
            <code>id</code>,
            <code>text</code>,
            <code>senderType</code>,
            <code>createdAt</code>,
          )}
        </p>

        <Endpoint method="POST" path="/conversations/:id/read" needs="messages:read" />
        <p>
          {t.rich(
            "Marca como leído todo lo que escribió el cliente. Responde con {0}, los mensajes que cambiaron.",
            <code>messageIds</code>,
          )}
        </p>

        <Endpoint method="POST" path="/messages/:id/status" needs="messages:read" />
        <p>
          {t.rich(
            "Marca un solo mensaje del cliente. Envía {0} o {1}.",
            <code>{`{ "status": "delivered" }`}</code>,
            <code>{`{ "status": "read" }`}</code>,
          )}
        </p>

        <Endpoint method="POST" path="/conversations/delivered" needs="messages:read" />
        <p>
          {t.rich(
            "Marca como entregado lo que escribió el cliente en hasta 100 conversaciones, sin marcarlo como leído. Envía {0}. Responde {1}.",
            <code>conversationIds</code>,
            <code>204</code>,
          )}
        </p>

        <Endpoint method="PATCH" path="/messages/:id" needs="messages:send" />
        <p>
          {t.rich(
            "Cambia el texto de un mensaje de tu cuenta, con {0}, hasta 15 minutos después de enviarlo.",
            <code>{`{ "text": "…" }`}</code>,
          )}
        </p>

        <Endpoint method="DELETE" path="/messages/:id" needs="messages:send" />
        <p>
          {t(
            "Elimina para todos un mensaje de tu cuenta, hasta 48 horas después de enviarlo. Borra también sus archivos.",
          )}
        </p>

        <Endpoint method="POST" path="/messages/:id/forward" needs="messages:send" />
        <p>
          {t.rich(
            "Reenvía un mensaje a entre 1 y 5 conversaciones. Envía {0} y, si quieres, {1} (hasta 36 caracteres): un reintento con el mismo devuelve las copias ya hechas. Cada copia cuenta como un mensaje enviado, y responde lo mismo que un envío a esa conversación.",
            <code>conversationIds</code>,
            <code>clientId</code>,
          )}
        </p>

        <Endpoint method="GET" path="/conversations/:id/media?kind=…" needs="messages:read" />
        <p>
          {t.rich(
            "Los mensajes de la conversación con fotos o videos ({0}), con documentos ({1}) o con enlaces ({2}), del más reciente al más antiguo, en páginas de {3} con {4} y {5}.",
            <code>media</code>,
            <code>documents</code>,
            <code>links</code>,
            <code>limit</code>,
            <code>before</code>,
            <code>nextCursor</code>,
          )}
        </p>

        <Endpoint method="POST" path="/conversations/:id/typing" needs="messages:send" />
        <p>
          {t.rich(
            "Le muestra al cliente «escribiendo…» durante unos segundos. Envía {0}, o {1} para «grabando audio…».",
            <code>{`{ "kind": "text" }`}</code>,
            <code>{`{ "kind": "audio" }`}</code>,
          )}
        </p>

        <Endpoint method="PUT" path="/messages/:id/reaction" needs="messages:send" />
        <p>
          {t.rich(
            "Reacciona a un mensaje. La cuenta tiene una sola reacción por mensaje: una nueva reemplaza la anterior, y {0} la quita. Los mensajes traen las de ambas partes en {1}.",
            <code>null</code>,
            <code>reactions</code>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl -X PUT {API}/messages/66f1c0a2e4b0a1b2c3d4e5f6/reaction \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "emoji": "👍" }'`}</CodeBlock>

        <Endpoint method="PUT" path="/messages/:id/vote" needs="messages:send" />
        <p>
          {t.rich(
            "Vota en una encuesta por la cuenta: {0} con los ids de las opciones (una sola si no es {1}); una lista vacía quita el voto. Responde {2}, con los votos de ambas partes en {3}.",
            <code>optionIds</code>,
            <code>multiple</code>,
            <code>poll</code>,
            <code>{`votes: { "agent": [...], "customer": [...] }`}</code>,
          )}
        </p>


        <h3 id="programados">{t("Mensajes programados")}</h3>
        <Endpoint method="POST" path="/conversations/:id/scheduled" needs="messages:send" />
        <p>
          {t.rich(
            "Deja un texto para que salga solo más tarde: {0} y {1}, de un minuto a 90 días. Cuando sale, cuenta en el plan, llega como cualquier mensaje y avisa con {2}; si la clave ya no puede enviar, queda con {3} y su {4}. Hasta 20 esperando por conversación.",
            <code>text</code>,
            <code>sendAt</code>,
            <code>message.created</code>,
            <code>{`"status": "failed"`}</code>,
            <code>error</code>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl -X POST {API}/conversations/66f1c0a2e4b0a1b2c3d4e5f0/scheduled \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "text": "Mañana es tu cita a las 9.", "sendAt": "2026-01-16T13:00:00-05:00" }'`}</CodeBlock>
        <Endpoint method="GET" path="/conversations/:id/scheduled" needs="messages:read" />
        <p>{t.rich("Los que esperan, el más próximo primero, y los que fallaron en la última semana, en {0}.", <code>scheduled</code>)}</p>
        <Endpoint method="DELETE" path="/scheduled/:id" needs="messages:send" />
        <p>{t("Cancela uno que aún no ha salido.")}</p>
      </section>

      <section id="broadcast-lists">
        <h2>{t("Listas de difusión")}</h2>
        <p>
          {t(
            "Una lista junta clientes de la cuenta para enviarles el mismo mensaje. Cada uno lo recibe en su propia conversación, sin ver a los demás, y cuenta en el plan como un mensaje por persona. Las personas de una lista se dan por el id de su conversación con la cuenta o por su teléfono, correo o documento. Solo entra quien ya tiene una conversación con la cuenta: a quien aún no, escríbele primero con POST /messages.",
          )}
        </p>
        <Endpoint method="GET" path="/broadcast-lists" needs="messages:send" />
        <p>
          {t.rich(
            "Las listas de la cuenta, en {0}, con {1}, {2} y {3}; y en {4}, cuántas personas puede tener cada lista según el plan.",
            <code>lists</code>,
            <code>id</code>,
            <code>name</code>,
            <code>memberCount</code>,
            <code>maxMembers</code>,
          )}
        </p>
        <Endpoint method="POST" path="/broadcast-lists" needs="messages:send" />
        <p>
          {t.rich(
            "Crea una lista con {0} (hasta 80 caracteres) y, si quieres, sus personas en {1} o {2}. La cuenta puede tener hasta 50. Responde 201 con la lista en {3}. Crearla no le escribe a nadie.",
            <code>name</code>,
            <code>conversationIds</code>,
            <code>customers</code>,
            <code>list</code>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl -X POST {API}/broadcast-lists \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "name": "Clientes VIP", "conversationIds": ["66f1c0a2e4b0a1b2c3d4e5f0"] }'`}</CodeBlock>
        <Endpoint method="GET" path="/broadcast-lists/:id" needs="messages:send" />
        <p>
          {t.rich(
            "La lista en {0} y sus personas en {1}, cada una como su conversación en {2}, en el orden en que se agregaron.",
            <code>list</code>,
            <code>members</code>,
            <code>GET /conversations</code>,
          )}
        </p>
        <Endpoint method="PATCH" path="/broadcast-lists/:id" needs="messages:send" />
        <p>
          {t.rich(
            "Cambia {0}, o reemplaza todas sus personas con {1}.",
            <code>name</code>,
            <code>conversationIds</code>,
          )}
        </p>
        <Endpoint method="POST" path="/broadcast-lists/:id/members" needs="messages:send" />
        <p>
          {t.rich(
            "Agrega personas por {0}, por {1} o por ambos. Quien ya estaba no se repite. Si la lista pasaría el máximo del plan, no cambia nada.",
            <code>conversationIds</code>,
            <code>customers</code>,
          )}
        </p>
        <Fields
          title={t("Campo")}
          rows={[
            ["conversationIds", t("Ids de conversaciones de la cuenta, hasta 1000.")],
            [
              "customers",
              <>
                {t.rich(
                  "Hasta 1000 personas como {0}, con {1} {2}, {3} o {4}, como en POST /messages.",
                  <code>{`{ "type", "value" }`}</code>,
                  <code>type</code>,
                  <code>phone</code>,
                  <code>email</code>,
                  <code>govId</code>,
                )}
              </>,
            ],
          ]}
        />
        <p>
          {t.rich(
            "Con {0}, la respuesta trae {1}: las que aún no tienen conversación con la cuenta, tal como las enviaste. Las demás sí se agregaron.",
            <code>customers</code>,
            <code>notFound</code>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl -X POST {API}/broadcast-lists/66f1c0a2e4b0a1b2c3d4e5f9/members \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "customers": [{ "type": "phone", "value": "+573001234567" }, { "type": "email", "value": "ana@example.com" }] }'`}</CodeBlock>
        <CodeBlock label={t("Respuesta 200")}>{`
{
  "list": { "id": "66f1c0a2e4b0a1b2c3d4e5f9", "name": "Clientes VIP", "memberCount": 42, ... },
  "notFound": [{ "type": "email", "value": "ana@example.com" }]
}`}</CodeBlock>
        <Endpoint method="POST" path="/broadcast-lists/:id/members/remove" needs="messages:send" />
        <p>
          {t.rich(
            "Quita personas por {0}, por {1} o por ambos; quien no estaba se ignora. Para quitar a una sola también sirve {2}. Su conversación con la cuenta no cambia.",
            <code>conversationIds</code>,
            <code>customers</code>,
            <code>DELETE /broadcast-lists/:id/members/:conversationId</code>,
          )}
        </p>
        <Endpoint method="POST" path="/broadcast-lists/match" needs="messages:send" />
        <p>
          {t.rich(
            "Dice quiénes de estas personas ya tienen conversación con la cuenta, sin cambiar ninguna lista: sirve para revisar una lista importada antes de guardarla. Recibe {0} (hasta 3000, varias formas de nombrar a una misma persona valen) y responde {1}, sus conversaciones sin repetir, y {2}.",
            <code>customers</code>,
            <code>members</code>,
            <code>notFound</code>,
          )}
        </p>
        <Endpoint method="DELETE" path="/broadcast-lists/:id" needs="messages:send" />
        <p>{t("Elimina la lista. Las conversaciones y los mensajes que ya se enviaron no cambian.")}</p>
        <Endpoint method="POST" path="/broadcast-lists/:id/messages" needs="messages:send" />
        <p>
          {t.rich(
            "Envía {0} o {1} a todas las personas de la lista, con un {2} tuyo: repetirlo con el mismo solo le escribe a quienes faltaron. Responde {3}, cuántos lo recibieron, y {4}, a quiénes no y por qué. Si se acaba el cupo del plan, se detiene. Por la API no se envían archivos a una lista.",
            <code>text</code>,
            <code>stickerId</code>,
            <code>clientId</code>,
            <code>sent</code>,
            <code>failed</code>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl -X POST {API}/broadcast-lists/66f1c0a2e4b0a1b2c3d4e5f9/messages \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "text": "Esta semana, 20 % de descuento.", "clientId": "promo-2026-12" }'`}</CodeBlock>
        <CodeBlock label={t("Respuesta 200")}>{`
{ "sent": 41, "failed": [{ "conversationId": "66f1c0a2e4b0a1b2c3d4e5f3", "error": "blocked_by_customer" }] }`}</CodeBlock>
      </section>

      <section id="stickers">
        <h2>{t("Stickers")}</h2>
        <Endpoint method="GET" path="/stickers?conversationId=…" needs="messages:read" />
        <p>
          {t.rich(
            "Los paquetes que se pueden usar en una conversación: los de tu organización y los de Mensaju. Envía el {0} de un sticker en {1}.",
            <code>id</code>,
            <code>stickerId</code>,
          )}
        </p>
        <CodeBlock label={t("Respuesta 200")}>{`
{
  "packs": [
    {
      "id": "mensaju",
      "name": "Mensaju",
      "stickers": [
        { "id": "mensaju:hola", "url": "/stickers/mensaju/hola.webp", "label": "¡Hola!", "animated": true }
      ]
    }
  ],
  "favorites": []
}`}</CodeBlock>
        <p>
          {t.rich(
            "{0} es relativa a la dirección de este sitio, pública y permanente. Los mensajes con un sticker lo traen en {1}. Crea los tuyos en {2}.",
            <code>url</code>,
            <code>sticker</code>,
            <Link href={panel}>{t("Stickers")}</Link>,
          )}
        </p>
      </section>

      <section id="gifs">
        <h2>{t("GIFs de KLIPY")}</h2>
        <p>
          {t.rich(
            "Para enviar un GIF o un sticker de KLIPY, búscalo tú en su API con tu propia llave de KLIPY y manda en {0} lo que te dio: {1} ({2} o {3}), su {4}, su {5} si quieres, y una de sus direcciones de {6} con su {7} y {8}. Solo se aceptan direcciones https de {9}, tal como KLIPY las da: no guardamos copia del archivo.",
            <code>klipy</code>,
            <code>type</code>,
            <code>"gif"</code>,
            <code>"sticker"</code>,
            <code>slug</code>,
            <code>title</code>,
            <code>file</code>,
            <code>width</code>,
            <code>height</code>,
            <code>static.klipy.com</code>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl -X POST {API}/messages \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "conversationId": "66f1c0a2e4b0a1b2c3d4e5f3", "clientId": "gif-1",
        "klipy": { "type": "gif", "slug": "hola-saludo--knYOX", "title": "Hola",
                   "url": "https://static.klipy.com/ii/…/lXkVtX81.webp", "width": 252, "height": 252 } }'`}</CodeBlock>
        <p>
          {t.rich(
            "El mensaje lo trae en {0}, con {1} {2}, {3} con la dirección de KLIPY y, si es un GIF, {4}. También se puede enviar a una lista de difusión.",
            <code>sticker</code>,
            <code>provider</code>,
            <code>"klipy"</code>,
            <code>url</code>,
            <code>{`"gif": true`}</code>,
          )}
        </p>
      </section>

      <section id="archivos">
        <h2>{t("Archivos")}</h2>
        <p>
          {t.rich(
            "Se envían en una conversación que ya existe, en dos pasos: subes el archivo y envías el mensaje con el {0} que te devolvemos.",
            <code>fileId</code>,
          )}
        </p>
        <Endpoint method="POST" path="/conversations/:id/files" needs="messages:send" />
        <CodeBlock label={t("1. Sube el archivo")}>{`
curl -X POST "{API}/conversations/66f1c0a2e4b0a1b2c3d4e5f0/files?fileName=factura.pdf" \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/pdf" \\
  --data-binary @factura.pdf`}</CodeBlock>
        <p>
          {t.rich(
            "El cuerpo de la petición es el archivo, y {0} dice qué es. Un documento necesita también {1}, con su extensión; si no sabes su tipo, envía {2} y lo tomamos del nombre.",
            <code>Content-Type</code>,
            <code>fileName</code>,
            <code>application/octet-stream</code>,
          )}
        </p>
        <CodeBlock label={t("Respuesta 201")}>{`
{
  "file": {
    "fileId": "3f9c2a1e-8b7d-4c6e-9a0f-1d2e3f4a5b6c.pdf",
    "type": "document",
    "mimeType": "application/pdf",
    "sizeBytes": 482113,
    "fileName": "factura.pdf"
  }
}`}</CodeBlock>
        <CodeBlock label={t("2. Envía el mensaje")}>{`
curl -X POST {API}/messages \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "conversationId": "66f1c0a2e4b0a1b2c3d4e5f0",
    "text": "${t("Aquí está tu factura.")}",
    "attachments": [{ "fileId": "3f9c2a1e-8b7d-4c6e-9a0f-1d2e3f4a5b6c.pdf" }]
  }'`}</CodeBlock>
        <Fields
          title={t("Tipo")}
          rows={[
            ["image", t("Hasta 15 MB")],
            ["video", t("Hasta 100 MB")],
            ["audio", t("Hasta 25 MB")],
            [
              "document",
              t("Hasta 100 MB. PDF, Word, Excel, PowerPoint, OpenDocument, RTF, TXT, CSV, ICS, VCF, ZIP y HEIC."),
            ],
          ]}
        />
        <p>{t("El tipo sale de {0}: imagen, video o audio, y documento todo lo demás.", "Content-Type")}</p>
        <Endpoint method="GET" path="/conversations/:id/files/:fileId" needs="messages:read" />
        <p>
          {t.rich(
            "Al leer mensajes, cada archivo trae su {0} y una {1} para descargarlo con la misma clave, relativa a la dirección de este sitio. Se puede descargar mientras el mensaje exista.",
            <code>fileId</code>,
            <code>url</code>,
          )}
        </p>
        <p>
          {t.rich(
            "Las notas de voz ganan, unos segundos después del envío, {0}: lo que se dice en ellas, en el idioma en que se habla. Llega con un {1}. No siempre está: falta si no se entiende nada, si la nota es muy larga o si el servicio no está disponible.",
            <code>transcript</code>,
            <code>message.updated</code>,
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl -OJ "{API}/conversations/66f1c0a2e4b0a1b2c3d4e5f0/files/3f9c2a1e-8b7d-4c6e-9a0f-1d2e3f4a5b6c.pdf" \\
  -H "Authorization: Bearer $MENSAJU_API_KEY"`}</CodeBlock>
      </section>

      <section id="perfil">
        <h2>{t("Perfil de la cuenta")}</h2>
        <Endpoint method="GET" path="/account" needs={t("cualquiera")} />
        <p>{t("Lo que ven tus clientes de la cuenta de la clave.")}</p>
        <CodeBlock label={t("Respuesta 200")}>{`
{
  "account": {
    "id": "66f1b000e4b0a1b2c3d4e5aa",
    "name": "Soporte",
    "description": "${t("Te ayudamos con tus pedidos.")}",
    "photoUrl": "/api/account/photo",
    "link": "/m/acme/soporte",
    "linkName": "acme/soporte",
    "country": "CO",
    "timeZone": "America/Bogota",
    "language": "es",
    "websites": ["https://acme.com"],
    "verified": true
  }
}`}</CodeBlock>
        <p>
          {t.rich(
            "{0} y {1} son relativos a la dirección de este sitio. {2} descarga la foto con la misma clave; {3} indica que es la de la organización, porque la cuenta no tiene una propia.",
            <code>photoUrl</code>,
            <code>link</code>,
            <code>GET /account/photo</code>,
            <code>photoInherited</code>,
          )}
        </p>

        <Endpoint method="PATCH" path="/account" needs="profile:write" />
        <p>
          {t.rich(
            "Cambia los campos que envíes. En los opcionales, {0} lo quita. Responde con el perfil.",
            <code>null</code>,
          )}
        </p>
        <Fields
          title={t("Campo")}
          rows={[
            ["name", t("El nombre, de hasta 200 caracteres.")],
            ["description", t("Opcional. Hasta 1000 caracteres.")],
            [
              "linkName",
              <>
                {t.rich(
                  "Opcional. El nombre del enlace público ({0}): de 3 a 30 letras minúsculas, números y guiones. En una cuenta de organización solo se elige el canal, {1} o {2}, y solo con la organización verificada; antes, el enlace es al azar. El enlace anterior sigue funcionando.",
                  <code>/m/…</code>,
                  <code>soporte</code>,
                  <code>acme/soporte</code>,
                )}
              </>,
            ],
            ["country", <>{t.rich("Opcional. El código ISO del país, como {0}.", <code>CO</code>)}</>],
            ["timeZone", <>{t.rich("Opcional. La zona horaria, como {0}.", <code>America/Bogota</code>)}</>],
            [
              "language",
              <>
                {t.rich(
                  "Opcional. {0}, {1} o {2}: el idioma de los avisos a quien aún no ha entrado.",
                  <code>es</code>,
                  <code>en</code>,
                  <code>pt</code>,
                )}
              </>,
            ],
            ["websites", t("Hasta 5 direcciones.")],
          ]}
        />
        <CodeBlock label={t("Petición")}>{`
curl -X PATCH {API}/account \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "name": "Soporte Acme", "linkName": "soporte" }'`}</CodeBlock>

        <Endpoint method="PUT" path="/account/photo" needs="profile:write" />
        <p>
          {t(
            "El cuerpo de la petición es la foto: JPEG, PNG, WebP o GIF, de hasta 5 MB. Una cuenta personal muestra la foto de su dueño, que no se cambia por aquí.",
          )}
        </p>
        <CodeBlock label={t("Petición")}>{`
curl -X PUT {API}/account/photo \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: image/png" \\
  --data-binary @logo.png`}</CodeBlock>

        <Endpoint method="DELETE" path="/account/photo" needs="profile:write" />
        <p>{t("Quita la foto de la cuenta. Vuelve a verse la de su organización, si tiene.")}</p>

        <Endpoint method="GET" path="/account/auto-replies" needs={t("cualquiera")} />
        <p>
          {t.rich(
            "Lo que la cuenta responde sola cuando un cliente escribe: {0}, para quien escribe por primera vez o después de 14 días; {1}, fuera de {2}, como mucho una vez cada 12 horas por conversación. Sin horario, la ausencia sale siempre. Estos mensajes no cuentan en el plan y llegan con {3}.",
            <code>greeting</code>,
            <code>away</code>,
            <code>hours</code>,
            <code>{`"automated": true`}</code>,
          )}
        </p>
        <Endpoint method="PUT" path="/account/auto-replies" needs="profile:write" />
        <p>{t("Cambia lo que envíes; lo demás se queda como estaba. Las horas van en la zona horaria de la cuenta y el día 0 es domingo.")}</p>
        <CodeBlock label={t("Petición")}>{`
curl -X PUT {API}/account/auto-replies \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "away": { "enabled": true, "text": "Volvemos mañana a las 8." },
    "hours": [{ "day": 1, "from": "08:00", "to": "18:00" }]
  }'`}</CodeBlock>
      </section>

      <section id="webhooks">
        <h2>{t("Webhooks")}</h2>
        <p>
          {t.rich(
            "Mensaju le hace un {0} a tu servidor cada vez que pasa algo en las conversaciones de una cuenta. Se configuran en la sección {1} de cada cuenta, con la dirección (https) y los eventos que quieres; ahí ves también las entregas de la última semana y puedes enviar una prueba.",
            <code>POST</code>,
            <strong>{t("Webhooks")}</strong>,
          )}
        </p>
        <Fields
          title={t("Evento")}
          rows={[
            ["message.created", t("Un mensaje nuevo, del cliente o de tu equipo. Trae el mensaje completo, como en Leer mensajes.")],
            ["message.updated", t("Un mensaje editado o eliminado para todos, o que ganó la tarjeta de su enlace o la transcripción de su nota de voz.")],
            ["conversation.read", t("El cliente leyó los mensajes de tu cuenta.")],
            ["conversation.accepted", t("El cliente aceptó la solicitud, respondiendo o con el botón.")],
            ["conversation.blocked", t("El cliente bloqueó la cuenta.")],
            ["conversation.unblocked", t("El cliente la desbloqueó.")],
            [
              "link.visited",
              <>{t.rich("Alguien abrió la conversación desde el enlace de la cuenta. Trae la llegada, como en {0}.", <code>GET /link-visits</code>)}</>,
            ],
            [
              "note.created",
              <>{t.rich("Alguien del equipo dejó una nota interna. Trae la nota, con {0}.", <code>mentions</code>)}</>,
            ],
            [
              "conversation.disappearing",
              <>
                {t.rich(
                  "Alguno de los dos activó o apagó los mensajes temporales. Trae {0} ({1} si se apagaron) y {2}.",
                  <code>disappearAfterMs</code>,
                  <code>null</code>,
                  <code>by</code>,
                )}
              </>,
            ],
            [
              "poll.voted",
              <>
                {t.rich(
                  "Alguien votó o quitó su voto en una encuesta. Trae {0}, {1} ({2} o {3}) y {4}, vacío si lo quitó.",
                  <code>messageId</code>,
                  <code>voter</code>,
                  <code>customer</code>,
                  <code>agent</code>,
                  <code>optionIds</code>,
                )}
              </>,
            ],
            [
              "conversation.labeled",
              <>{t.rich("Tu equipo cambió las etiquetas de una conversación. Trae todas las que quedaron en {0}.", <code>labelIds</code>)}</>,
            ],
          ]}
        />
        <CodeBlock label={t("Lo que recibe tu servidor")}>{`
POST https://miempresa.com/webhooks/mensaju
Mensaju-Event: message.created
Mensaju-Delivery: evt_6b1f…
Mensaju-Signature: t=1768485802,v1=5f8a…

{
  "id": "evt_6b1f…",
  "type": "message.created",
  "createdAt": "2026-01-15T14:03:22.000Z",
  "accountId": "66f1b000e4b0a1b2c3d4e5aa",
  "data": {
    "conversationId": "66f1c0a2e4b0a1b2c3d4e5f0",
    "customerId": "66f1bfffe4b0a1b2c3d4e5cc",
    "message": { "id": "…", "senderType": "customer", "text": "${t("¿Me envías la factura?")}", "…": "…" }
  }
}`}</CodeBlock>
        <p>
          {t.rich(
            "Para saber que viene de Mensaju, calcula el HMAC-SHA256 de {0} con el secreto que te mostramos al crearlo y compáralo con {1}. Rechaza los que tengan un {2} de hace más de 5 minutos.",
            <code>t + "." + cuerpo</code>,
            <code>v1</code>,
            <code>t</code>,
          )}
        </p>
        <CodeBlock label="Node.js">{`
import { createHmac, timingSafeEqual } from "node:crypto";

function fromMensaju(rawBody, header, secret) {
  const { t, v1 } = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = createHmac("sha256", secret).update(\`\${t}.\${rawBody}\`).digest("hex");
  return timingSafeEqual(Buffer.from(expected), Buffer.from(v1));
}`}</CodeBlock>
        <p>
          {t.rich(
            "Responde con un código 2xx en menos de 10 segundos. Si no, lo intentamos hasta 10 veces durante unas 8 horas, cada vez esperando el doble; usa {0} para no procesar dos veces el mismo evento. Si lleva 50 fallos seguidos y más de un día sin responder bien, el webhook se apaga y hay que encenderlo de nuevo.",
            <code>Mensaju-Delivery</code>,
          )}
        </p>
      </section>

      <McpGuide>
        {t.rich(
          "En {0}, abre la configuración de la cuenta y entra a {1}.",
          <Link href={panel}>{t("Cuentas")}</Link>,
          <strong>{t("Claves de API")}</strong>,
        )}
      </McpGuide>

      <section id="limites">
        <h2>{t("Límites")}</h2>
        <ul>
          <li>{t("Sin verificar, 20 mensajes por hora entre todas las cuentas de la organización.")}</li>
          <li>
            {t.rich(
              "Los de tu plan, también entre todas las cuentas: mensajes por día y contactos al mes. Un contacto es cada cliente distinto al que le escribes en el mes. {0}.",
              <Link href="/pricing">{t("Ver los planes")}</Link>,
            )}
          </li>
          <li>
            {t(
              "600 peticiones por minuto con cada clave. Las que llegan sin una clave válida se cuentan por dirección IP.",
            )}
          </li>
          <li>{t("Por MCP, 300 peticiones y 10 búsquedas en toda la bandeja por minuto con cada clave.")}</li>
        </ul>
        <p>
          {t.rich("Al pasar un límite la respuesta es {0}. Espera antes de intentarlo otra vez.", <code>429</code>)}
        </p>
      </section>

      <section id="errores">
        <h2>{t("Errores")}</h2>
        <p>{t.rich("El código HTTP dice qué tipo de error fue y {0} dice cuál:", <code>error</code>)}</p>
        <CodeBlock label={t("Respuesta 403")}>{`
{ "error": "account_blocked" }`}</CodeBlock>
        <Fields
          title={t("Error")}
          rows={[
            ["400 invalid_request", <>{t.rich("Falta un dato o no es válido. {0} dice cuál.", <code>issues</code>)}</>],
            ["400 invalid_json", t("El cuerpo de la petición no es JSON válido.")],
            ["400 file_not_found", <>{t.rich("Ese {0} no se subió a esa conversación.", <code>fileId</code>)}</>],
            [
              "400 attachment_type_mismatch",
              <>
                {t.rich(
                  "El {0} no corresponde al {1}, o ese documento no se permite.",
                  <code>mimeType</code>,
                  <code>type</code>,
                )}
              </>,
            ],
            ["400 only_text_can_be_edited", t("El mensaje no tiene texto que cambiar.")],
            [
              "400 attachments_require_conversation",
              <>{t.rich("Los archivos necesitan {0}.", <code>conversationId</code>)}</>,
            ],
            ["400 sticker_not_available", t("Ese sticker no existe, se quitó o es de otra organización.")],
            [
              "400 reply_not_found",
              <>{t.rich("El mensaje de {0} no está en esa conversación.", <code>replyToId</code>)}</>,
            ],
            ["400 invalid_members", t("Alguna conversación no es de la cuenta de la lista.")],
            ["400 broadcast_list_empty", t("La lista no tiene a nadie.")],
            ["400 broadcast_files_not_supported", t("Por la API, a una lista solo se le envía texto o un sticker.")],
            ["400 not_in_team", t("Alguna de las personas mencionadas no lee esa conversación.")],
            ["403 not_your_note", t("Solo quien escribió la nota puede borrarla.")],
            ["400 invalid_disappear_after", t("Ese tiempo no es uno de los permitidos.")],
            [
              "400 view_once_needs_one_photo_or_video",
              t("Ver una vez va con una sola foto o video, sin texto."),
            ],
            ["400 option_not_found", t("Esa opción no existe en ese mensaje.")],
            ["400 only_one_option", t("La encuesta solo admite una opción.")],
            ["400 cannot_forward", t("Las encuestas no se reenvían.")],
            ["400 label_not_found", t("Alguna etiqueta no existe o es de otra cuenta.")],
            ["400 photo_type_not_allowed", t("La foto no es JPEG, PNG, WebP ni GIF.")],
            ["400 photo_of_the_owner", t("Una cuenta personal muestra la foto de su dueño.")],
            ["401 invalid_api_token", t("La clave no existe, venció o fue revocada.")],
            ["403 forbidden", t("La clave no tiene ese permiso, o la conversación es de otra cuenta.")],
            ["403 not_your_message", t("Solo puedes cambiar los mensajes que escribió tu cuenta.")],
            ["403 account_blocked", t("La cuenta está suspendida o no fue aprobada.")],
            ["403 blocked_by_customer", t("El cliente bloqueó la cuenta.")],
            ["404 not_found", t("No existe.")],
            ["409 too_late", t("Ya pasó el tiempo para editar o eliminar ese mensaje.")],
            ["409 link_name_taken", t("Otra cuenta ya usa ese nombre de enlace.")],
            ["409 link_name_requires_verification", t("La organización aún no está verificada: su enlace es al azar.")],
            [
              "403 name_needs_review",
              t("El nombre o el enlace coincide con una marca conocida o una palabra ofensiva: pídelo desde el panel, donde lo aprueba el equipo de Mensaju."),
            ],
            [
              "409 broadcast_members_limit",
              <>{t.rich("La lista pasaría las personas que permite el plan, que vienen en {0}.", <code>limit</code>)}</>,
            ],
            ["409 broadcast_list_limit_reached", t("La cuenta ya tiene 50 listas de difusión.")],
            ["409 label_name_taken", t("Ya hay una etiqueta con ese nombre.")],
            ["409 external_id_taken", t("Otro contacto de la cuenta ya tiene ese identificador.")],
            ["409 shortcut_taken", t("Ya hay una respuesta rápida con ese atajo.")],
            [
              "409 too_many_labels",
              t("La cuenta llegó a 20 etiquetas, o a 100 respuestas rápidas con too_many_quick_replies."),
            ],
            [
              "409 request_pending",
              t("Ya enviaste 3 mensajes a alguien que aún no acepta la solicitud. Espera a que responda."),
            ],
            ["411 length_required", <>{t.rich("Falta el encabezado {0}.", <code>Content-Length</code>)}</>],
            ["413 attachment_too_large", t("El archivo pasa del tamaño permitido.")],
            ["413 photo_too_large", t("La foto pasa de 5 MB.")],
            [
              "426 app_outdated",
              t(
                "Solo para las apps de Android y iPhone: esa versión ya no funciona y hay que actualizarla. Tu servidor no lo recibe.",
              ),
            ],
            [
              "429 customer_requests_exceeded",
              t("Esa persona ya recibió hoy solicitudes de 2 cuentas distintas. Inténtalo mañana."),
            ],
            ["429 rate_limit_exceeded", t("Llegaste a los 20 mensajes por hora de una cuenta sin verificar.")],
            ["429 too_many_searches", t("Demasiadas búsquedas en toda la bandeja: hasta 30 por minuto.")],
            [
              "429 daily_messages_exceeded",
              t("Se acabaron los mensajes de hoy de tu plan. Se renuevan a la medianoche, hora de Colombia."),
            ],
            [
              "429 monthly_contacts_exceeded",
              t(
                "Se acabaron los contactos nuevos del mes. Puedes seguir con los clientes a los que ya les escribiste este mes.",
              ),
            ],
          ]}
        />
      </section>
    </div>
  );
}
