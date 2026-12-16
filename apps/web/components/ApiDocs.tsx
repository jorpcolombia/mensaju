"use client";

import type { Text } from "../lib/i18n";
import Link from "next/link";
import { CodeBlock } from "./CodeBlock";
import { Fields } from "./settings/Fields";
import { McpGuide } from "./settings/McpGuide";
import { useT } from "./I18n";

const SECTIONS: [id: string, label: Text][] = [
  ["empezar", "Primer mensaje"],
  ["claves", "Claves y permisos"],
  ["enviar", "Enviar mensajes"],
  ["conversaciones", "Conversaciones"],
  ["mensajes", "Leer mensajes"],
  ["stickers", "Stickers"],
  ["archivos", "Archivos"],
  ["tiempo-real", "Tiempo real"],
  ["webhooks", "Webhooks"],
  ["mcp", "IA y MCP"],
  ["limites", "Límites"],
  ["errores", "Errores"],
];

function Endpoint({ method, path, needs }: { method: string; path: string; needs: string }) {
  const t = useT();
  return (
    <h3 className="ruta">
      <span className="badge">{method}</span> <code>{path}</code>
      <small className="muted">{t("Permiso: {0}", needs)}</small>
    </h3>
  );
}

/**
 * The API documentation, written by hand: update it whenever a route usable with an API token changes.
 * Inside an organization's settings its links go to that organization; on the public page, to the panel and the plans.
 */
export function ApiDocs({ organizationId }: { organizationId?: string }) {
  const t = useT();
  const panel = organizationId ? `/panel/organizations/${organizationId}` : "/panel";
  const Title = organizationId ? "h2" : "h1";
  return (
    <div className="docs">
      <section>
        <Title>{t("Documentación de la API")}</Title>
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
              t("Leer mensajes: ver conversaciones y mensajes, marcarlos como leídos y recibirlos en tiempo real."),
            ],
            [
              "messages:send",
              t(
                "Enviar mensajes: escribir, editar, eliminar, reenviar, reaccionar, subir archivos y ponerle nombre a un cliente.",
              ),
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
            "Si tu cuenta le escribe primero a alguien, le llega como solicitud ({0}). Hasta que responda o la acepte, puedes enviarle {1} mensajes en total; el siguiente responde {2}, y no verás si los leyó. La persona también puede bloquear la cuenta ({3}); entonces todo envío responde {4}.",
            <code>requestPending: true</code>,
            3,
            <code>409 request_pending</code>,
            <code>blocked: true</code>,
            <code>403 blocked_by_customer</code>,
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
                "Busca por nombre del cliente, teléfono o texto de los mensajes. No distingue mayúsculas ni tildes. Usa de 2 a 100 caracteres y, para un teléfono, al menos sus últimos 7 números.",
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
          )}
        </p>

        <Endpoint method="GET" path="/conversations/:id" needs="messages:read" />
        <p>{t.rich("Una sola conversación, dentro de {0}.", <code>conversation</code>)}</p>

        <Endpoint method="PATCH" path="/conversations/:id" needs="messages:send" />
        <p>{t.rich("Cambia el nombre del cliente. Envía {0} para quitarlo.", <code>null</code>)}</p>
        <CodeBlock label={t("Petición")}>{`
curl -X PATCH {API}/conversations/66f1c0a2e4b0a1b2c3d4e5f0 \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "customerName": "Laura Gómez" }'`}</CodeBlock>
      </section>

      <section id="mensajes">
        <h2>{t("Leer mensajes")}</h2>
        <Endpoint method="GET" path="/conversations/:id/messages" needs="messages:read" />
        <p>
          {t.rich(
            "Trae los mensajes más recientes, ordenados del más antiguo al más nuevo. Acepta {0} (de 1 a 100) y {1}, con el {2} de la respuesta anterior. Los que escribió el cliente tienen {3}. Un mensaje puede traer también {4}, {5} o {6}; uno eliminado ya no trae su contenido.",
            <code>limit</code>,
            <code>before</code>,
            <code>nextCursor</code>,
            <code>senderType: "customer"</code>,
            <code>editedAt</code>,
            <code>forwarded</code>,
            <code>deletedAt</code>,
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
            "Reenvía un mensaje a entre 1 y 5 conversaciones. Envía {0}. Cada copia cuenta como un mensaje enviado.",
            <code>conversationIds</code>,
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
            <Link href={organizationId ? `${panel}/stickers` : panel}>{t("Stickers")}</Link>,
          )}
        </p>
      </section>

      <section id="archivos">
        <h2>{t("Archivos")}</h2>
        <p>
          {t(
            "Se envían en una conversación que ya existe, en tres pasos: pides un enlace, subes el archivo y envías el mensaje.",
          )}
        </p>
        <Endpoint method="POST" path="/attachments/presign" needs="messages:send" />
        <CodeBlock label={t("1. Pide el enlace de subida")}>{`
curl -X POST {API}/attachments/presign \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "conversationId": "66f1c0a2e4b0a1b2c3d4e5f0",
    "type": "image",
    "mimeType": "image/jpeg",
    "sizeBytes": 482113
  }'`}</CodeBlock>
        <p>
          {t.rich(
            "Responde con {0}, {1} y {2}. El enlace dura 5 minutos.",
            <code>uploadUrl</code>,
            <code>s3Key</code>,
            <code>expiresAt</code>,
          )}
        </p>
        <CodeBlock label={t("2. Sube el archivo, con el mismo tipo")}>{`
curl -X PUT "$UPLOAD_URL" \\
  -H "Content-Type: image/jpeg" \\
  --data-binary @foto.jpg`}</CodeBlock>
        <CodeBlock label={t("3. Envía el mensaje")}>{`
curl -X POST {API}/messages \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "conversationId": "66f1c0a2e4b0a1b2c3d4e5f0",
    "text": "Así quedó.",
    "attachments": [
      { "type": "image", "s3Key": "EL_S3KEY_DEL_PASO_1", "mimeType": "image/jpeg", "sizeBytes": 482113 }
    ]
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
        <p>
          {t.rich(
            "Un documento necesita también {0}, con su extensión, tanto al pedir el enlace como al enviar el mensaje. Su {1} debe ser el de esa extensión.",
            <code>fileName</code>,
            <code>mimeType</code>,
          )}
        </p>
        <p>
          {t.rich(
            "Al leer mensajes, cada archivo trae una {0} temporal para descargarlo. Si venció, pide otra con {1}.",
            <code>url</code>,
            <code>GET /attachments/url?conversationId=…&amp;s3Key=…</code>,
          )}
        </p>
      </section>

      <section id="tiempo-real">
        <h2>{t("Tiempo real")}</h2>
        <Endpoint method="POST" path="/ably/token" needs="messages:read" />
        <p>
          {t.rich(
            "Los mensajes nuevos se reciben por Ably. Esta ruta devuelve el permiso temporal que pide su cliente en {0}. Solo sirve para escuchar; para escribir usa {1}.",
            <code>authCallback</code>,
            <code>POST /messages</code>,
          )}
        </p>
        <Fields
          title={t("Canal")}
          rows={[
            [
              "account:ID:notifications",
              <>
                {t.rich(
                  "Avisa con {0} y {1}, que traen {2} y, si es por un mensaje nuevo, quién lo escribió ({3}), {4}, {5} y {6}. Cuando alguien de tu equipo lee la conversación llega {7}. Cuando el cliente recibe o lee el último mensaje llega {8}, y cuando está escribiendo, {9}.",
                  <code>conversation.created</code>,
                  <code>conversation.updated</code>,
                  <code>conversationId</code>,
                  <code>senderType</code>,
                  <code>messageId</code>,
                  <code>lastMessageAt</code>,
                  <code>lastMessagePreview</code>,
                  <code>conversation.read</code>,
                  <code>conversation.status</code>,
                  <code>typing</code>,
                )}
              </>,
            ],
            [
              "conversation:ID",
              <>
                {t.rich(
                  "Trae cada mensaje en {0}, y los cambios de estado en {1}, {2} y {3}. Las reacciones llegan en {4}, y los mensajes editados o eliminados en {5}.",
                  <code>message.new</code>,
                  <code>message.status</code>,
                  <code>messages.delivered</code>,
                  <code>messages.read</code>,
                  <code>message.reaction</code>,
                  <code>message.updated</code>,
                )}
              </>,
            ],
          ]}
        />
        <p>
          {t.rich(
            "El permiso incluye las 200 conversaciones más recientes. Cuando llegue {0}, renuévalo con {1} para poder escuchar esa conversación. Para escuchar solo una, envía {2} al pedirlo. Desde un servidor, lo más sencillo son los {3}.",
            <code>conversation.created</code>,
            <code>auth.authorize()</code>,
            <code>conversationId</code>,
            <a href="#webhooks">{t("Webhooks")}</a>,
          )}
        </p>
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
            ["message.updated", t("Un mensaje editado o eliminado para todos.")],
            ["conversation.read", t("El cliente leyó los mensajes de tu cuenta.")],
            ["conversation.accepted", t("El cliente aceptó la solicitud, respondiendo o con el botón.")],
            ["conversation.blocked", t("El cliente bloqueó la cuenta.")],
            ["conversation.unblocked", t("El cliente la desbloqueó.")],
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
            "Responde con un código 2xx en menos de 10 segundos. Si no, lo intentamos hasta 5 veces en el siguiente minuto; usa {0} para no procesar dos veces el mismo evento. Tras 50 fallos seguidos el webhook se apaga y hay que encenderlo de nuevo.",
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
              organizationId ? (
                <Link href={`${panel}/plan`}>{t("Ver tu plan y lo que llevas")}</Link>
              ) : (
                <Link href="/pricing">{t("Ver los planes")}</Link>
              ),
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
            ["400 attachment_not_uploaded", t("El archivo no se ha subido al enlace del paso 1.")],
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
            ["401 invalid_api_token", t("La clave no existe, venció o fue revocada.")],
            ["403 forbidden", t("La clave no tiene ese permiso, o la conversación es de otra cuenta.")],
            ["403 not_your_message", t("Solo puedes cambiar los mensajes que escribió tu cuenta.")],
            ["403 account_blocked", t("La cuenta está suspendida o no fue aprobada.")],
            ["403 blocked_by_customer", t("El cliente bloqueó la cuenta.")],
            ["404 not_found", t("No existe.")],
            ["409 too_late", t("Ya pasó el tiempo para editar o eliminar ese mensaje.")],
            [
              "409 request_pending",
              t("Ya enviaste 3 mensajes a alguien que aún no acepta la solicitud. Espera a que responda."),
            ],
            ["413 attachment_too_large", t("El archivo pasa del tamaño permitido.")],
            ["429 rate_limit_exceeded", t("Llegaste a los 20 mensajes por hora de una cuenta sin verificar.")],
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
