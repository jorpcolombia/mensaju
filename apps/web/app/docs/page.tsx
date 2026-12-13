import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CodeBlock } from "../../components/CodeBlock";
import { StaffBar } from "../../components/StaffBar";

export const metadata: Metadata = {
  title: "Documentación de la API",
  description: "Envía y lee mensajes de tu cuenta desde tu propio servidor.",
};

const SECTIONS = [
  ["empezar", "Primer mensaje"],
  ["claves", "Claves y permisos"],
  ["enviar", "Enviar mensajes"],
  ["conversaciones", "Conversaciones"],
  ["mensajes", "Leer mensajes"],
  ["archivos", "Fotos, videos y audios"],
  ["tiempo-real", "Tiempo real"],
  ["limites", "Límites"],
  ["errores", "Errores"],
] as const;

function Endpoint({ method, path, needs }: { method: string; path: string; needs: string }) {
  return (
    <h3 className="ruta">
      <span className="badge">{method}</span> <code>{path}</code>
      <small className="muted">Permiso: {needs}</small>
    </h3>
  );
}

function Fields({ title, rows }: { title: string; rows: [name: string, text: ReactNode][] }) {
  return (
    <div className="tabla">
      <table>
        <thead>
          <tr>
            <th>{title}</th>
            <th>Qué es</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, text]) => (
            <tr key={name}>
              <td>
                <code>{name}</code>
              </td>
              <td>{text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ApiDocsPage() {
  return (
    <>
      <StaffBar />
      <div className="panel docs">
        <main>
          <h1>Documentación de la API</h1>
          <p className="muted">Envía y lee mensajes de una cuenta desde tu propio servidor.</p>
          <div className="ajustes">
            <nav className="lateral" aria-label="Contenido">
              {SECTIONS.map(([id, label]) => (
                <a key={id} href={`#${id}`}>
                  {label}
                </a>
              ))}
            </nav>
            <div>
              <section id="empezar">
                <h2>Primer mensaje</h2>
                <p>
                  Crea una clave en la configuración de tu cuenta, en <strong>Claves de API</strong>, con el permiso
                  «Enviar mensajes». Puedes llegar desde <Link href="/panel">Organizaciones y cuentas</Link>. Luego
                  llama a la API con esa clave:
                </p>
                <CodeBlock label="Petición">{`
curl -X POST {API}/messages \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "customer": { "type": "phone", "value": "+573001234567", "name": "Laura Gómez" },
    "text": "Hola, Laura. Tu pedido ya salió."
  }'`}</CodeBlock>
                <p>
                  Si no había una conversación con esa persona, se crea. Si nunca ha entrado, le avisamos por SMS o
                  correo que tiene un mensaje.
                </p>
              </section>

              <section id="claves">
                <h2>Claves y permisos</h2>
                <p>
                  Envía la clave en cada petición, en el encabezado <code>Authorization: Bearer snd_…</code>. Cada
                  clave pertenece a una sola cuenta: escribe como esa cuenta y solo ve sus conversaciones.
                </p>
                <Fields
                  title="Permiso"
                  rows={[
                    ["messages:read", "Leer mensajes: ver conversaciones y mensajes, marcarlos como leídos y recibirlos en tiempo real."],
                    ["messages:send", "Enviar mensajes: escribir, subir archivos y ponerle nombre a un cliente."],
                  ]}
                />
                <p className="nota">
                  Guarda la clave solo en tu servidor. Quien la tenga puede escribir como tu cuenta. Si se filtra,
                  revócala en la configuración y deja de funcionar de inmediato.
                </p>
              </section>

              <section id="enviar">
                <h2>Enviar mensajes</h2>
                <Endpoint method="POST" path="/messages" needs="messages:send" />
                <p>
                  Di a quién le escribes con <code>customer</code> o con <code>conversationId</code>.
                </p>
                <Fields
                  title="Campo"
                  rows={[
                    ["customer.type", <>Cómo lo identificas: <code>phone</code>, <code>email</code> o <code>govId</code> (documento).</>],
                    ["customer.value", "El teléfono con el indicativo del país (+57…), el correo o el número de documento."],
                    ["customer.name", "Opcional. Cómo lo llama tu equipo; el cliente no lo ve. Reemplaza el nombre anterior."],
                    ["conversationId", "Para responder en una conversación que ya existe."],
                    ["text", "El mensaje, de hasta 4096 caracteres. Es opcional si envías archivos."],
                    ["attachments", <>Hasta 10 archivos, solo con <code>conversationId</code>. Mira <a href="#archivos">Fotos, videos y audios</a>.</>],
                  ]}
                />
                <CodeBlock label="Respuesta 201">{`
{
  "message": {
    "id": "66f1c0a2e4b0a1b2c3d4e5f6",
    "conversationId": "66f1c0a2e4b0a1b2c3d4e5f0",
    "accountId": "66f1b000e4b0a1b2c3d4e5aa",
    "senderType": "agent",
    "senderId": "66f1b111e4b0a1b2c3d4e5bb",
    "viaApiToken": true,
    "text": "Hola, Laura. Tu pedido ya salió.",
    "attachments": [],
    "status": "sent",
    "createdAt": "2026-01-15T14:03:22.000Z"
  }
}`}</CodeBlock>
                <p>
                  <code>status</code> pasa de <code>sent</code> a <code>delivered</code> y a <code>read</code> cuando
                  el cliente lo recibe y lo lee.
                </p>
              </section>

              <section id="conversaciones">
                <h2>Conversaciones</h2>
                <Endpoint method="GET" path="/conversations" needs="messages:read" />
                <p>Las conversaciones de la cuenta, con la más reciente primero.</p>
                <Fields
                  title="Parámetro"
                  rows={[
                    ["q", "Busca por nombre del cliente, teléfono o texto de los mensajes. No distingue mayúsculas ni tildes. Usa de 2 a 100 caracteres y, para un teléfono, al menos sus últimos 7 números."],
                    ["limit", "Cuántas traer, de 1 a 100. Si no lo envías, son 50."],
                    ["before", <>El <code>nextCursor</code> de la respuesta anterior, para traer las que siguen.</>],
                  ]}
                />
                <CodeBlock label="Petición">{`
curl -G {API}/conversations \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  --data-urlencode "q=factura"`}</CodeBlock>
                <CodeBlock label="Respuesta 200">{`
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
      "unreadCount": 1,
      "createdAt": "2026-01-15T14:03:22.000Z"
    }
  ],
  "nextCursor": "2026-01-15T14:05:10.000Z"
}`}</CodeBlock>
                <p>
                  <code>matchedText</code> solo viene cuando la búsqueda coincide con un mensaje, y{" "}
                  <code>nextCursor</code> solo cuando hay más resultados.
                </p>

                <Endpoint method="GET" path="/conversations/:id" needs="messages:read" />
                <p>
                  Una sola conversación, dentro de <code>conversation</code>.
                </p>

                <Endpoint method="PATCH" path="/conversations/:id" needs="messages:send" />
                <p>
                  Cambia el nombre del cliente. Envía <code>null</code> para quitarlo.
                </p>
                <CodeBlock label="Petición">{`
curl -X PATCH {API}/conversations/66f1c0a2e4b0a1b2c3d4e5f0 \\
  -H "Authorization: Bearer $MENSAJU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "customerName": "Laura Gómez" }'`}</CodeBlock>
              </section>

              <section id="mensajes">
                <h2>Leer mensajes</h2>
                <Endpoint method="GET" path="/conversations/:id/messages" needs="messages:read" />
                <p>
                  Trae los mensajes más recientes, ordenados del más antiguo al más nuevo. Acepta <code>limit</code>{" "}
                  (de 1 a 100) y <code>before</code>, con el <code>nextCursor</code> de la respuesta anterior. Los que
                  escribió el cliente tienen <code>senderType: "customer"</code>.
                </p>
                <CodeBlock label="Petición">{`
curl "{API}/conversations/66f1c0a2e4b0a1b2c3d4e5f0/messages?limit=20" \\
  -H "Authorization: Bearer $MENSAJU_API_KEY"`}</CodeBlock>

                <Endpoint method="POST" path="/conversations/:id/read" needs="messages:read" />
                <p>
                  Marca como leído todo lo que escribió el cliente. Responde con <code>messageIds</code>, los mensajes
                  que cambiaron.
                </p>

                <Endpoint method="POST" path="/messages/:id/status" needs="messages:read" />
                <p>
                  Marca un solo mensaje del cliente. Envía <code>{`{ "status": "delivered" }`}</code> o{" "}
                  <code>{`{ "status": "read" }`}</code>.
                </p>
              </section>

              <section id="archivos">
                <h2>Fotos, videos y audios</h2>
                <p>
                  Se envían en una conversación que ya existe, en tres pasos: pides un enlace, subes el archivo y
                  envías el mensaje.
                </p>
                <Endpoint method="POST" path="/attachments/presign" needs="messages:send" />
                <CodeBlock label="1. Pide el enlace de subida">{`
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
                  Responde con <code>uploadUrl</code>, <code>s3Key</code> y <code>expiresAt</code>. El enlace dura 5
                  minutos.
                </p>
                <CodeBlock label="2. Sube el archivo, con el mismo tipo">{`
curl -X PUT "$UPLOAD_URL" \\
  -H "Content-Type: image/jpeg" \\
  --data-binary @foto.jpg`}</CodeBlock>
                <CodeBlock label="3. Envía el mensaje">{`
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
                  title="Tipo"
                  rows={[
                    ["image", "Hasta 15 MB"],
                    ["video", "Hasta 100 MB"],
                    ["audio", "Hasta 25 MB"],
                  ]}
                />
                <p>
                  Al leer mensajes, cada archivo trae una <code>url</code> temporal para descargarlo. Si venció, pide
                  otra con <code>GET /attachments/url?conversationId=…&amp;s3Key=…</code>.
                </p>
              </section>

              <section id="tiempo-real">
                <h2>Tiempo real</h2>
                <Endpoint method="POST" path="/ably/token" needs="messages:read" />
                <p>
                  Los mensajes nuevos se reciben por Ably. Esta ruta devuelve el permiso temporal que pide su cliente
                  en <code>authCallback</code>. Solo sirve para escuchar; para escribir usa <code>POST /messages</code>.
                </p>
                <Fields
                  title="Canal"
                  rows={[
                    ["account:ID:notifications", <>Avisa con <code>conversation.created</code> y <code>conversation.updated</code>, que traen <code>conversationId</code>.</>],
                    ["conversation:ID", <>Trae cada mensaje en <code>message.new</code>, y los cambios de estado en <code>message.status</code> y <code>messages.read</code>.</>],
                  ]}
                />
                <p>
                  Cuando llegue <code>conversation.created</code>, renueva el permiso con{" "}
                  <code>auth.authorize()</code> para poder escuchar esa conversación. Todavía no enviamos webhooks: si
                  no usas Ably, consulta <code>GET /conversations</code> cada cierto tiempo.
                </p>
              </section>

              <section id="limites">
                <h2>Límites</h2>
                <ul>
                  <li>Sin verificar, 20 mensajes por hora entre todas las cuentas de la organización.</li>
                  <li>Con la verificación aprobada, sin límite de mensajes por hora.</li>
                  <li>120 peticiones por minuto desde una misma dirección IP, en cualquier caso.</li>
                </ul>
                <p>
                  Al pasar un límite la respuesta es <code>429</code>. Espera antes de intentarlo otra vez.
                </p>
              </section>

              <section id="errores">
                <h2>Errores</h2>
                <p>
                  El código HTTP dice qué tipo de error fue y <code>error</code> dice cuál:
                </p>
                <CodeBlock label="Respuesta 403">{`
{ "error": "account_blocked" }`}</CodeBlock>
                <Fields
                  title="Error"
                  rows={[
                    ["400 invalid_request", <>Falta un dato o no es válido. <code>issues</code> dice cuál.</>],
                    ["400 attachment_not_uploaded", "El archivo no se ha subido al enlace del paso 1."],
                    ["400 attachments_require_conversation", <>Los archivos necesitan <code>conversationId</code>.</>],
                    ["401 invalid_api_token", "La clave no existe, venció o fue revocada."],
                    ["403 forbidden", "La clave no tiene ese permiso, o la conversación es de otra cuenta."],
                    ["403 account_blocked", "La cuenta está suspendida o no fue aprobada."],
                    ["404 not_found", "No existe."],
                    ["413 attachment_too_large", "El archivo pasa del tamaño permitido."],
                    ["429 rate_limit_exceeded", "Llegaste a los 20 mensajes por hora de una cuenta sin verificar."],
                  ]}
                />
              </section>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
