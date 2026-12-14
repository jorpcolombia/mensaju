import type { ReactNode } from "react";
import { CodeBlock } from "../CodeBlock";
import { Fields } from "./Fields";

/**
 * How to connect an AI assistant (any MCP client) to an account, shown in the organization's API docs and
 * in each account's settings. `children` says where to create the key from there. Goes inside `.docs`.
 */
export function McpGuide({ children }: { children: ReactNode }) {
  return (
    <section id="mcp">
      <h2>IA y MCP</h2>
      <p>
        Conecta tu asistente de inteligencia artificial a una cuenta y pídele, por ejemplo, «¿qué clientes están
        esperando respuesta?» o «respóndele a Laura que su pedido sale mañana». Sirve con los asistentes compatibles con
        MCP, un estándar para conectar la IA con otros servicios.
      </p>
      <CodeBlock label="Dirección del servidor">{`{API}/mcp`}</CodeBlock>

      <h3 className="ruta">1. Crea una clave para tu asistente</h3>
      <p>
        {children} Crea una clave solo para esto, para poder revocarla sin afectar lo demás. Los permisos deciden qué
        puede hacer:
      </p>
      <Fields
        title="Permiso"
        rows={[
          ["messages:read", "Leer mensajes: ver y buscar conversaciones, leerlas y marcarlas como leídas."],
          ["messages:send", "Enviar mensajes: responder, escribirle a un cliente y editar un mensaje recién enviado."],
        ]}
      />
      <p>Para que solo consulte, sin escribirle a nadie, marca únicamente «Leer mensajes».</p>

      <h3 className="ruta">2. Conéctala</h3>
      <p>
        Agrega un servidor MCP en tu asistente con la dirección de arriba y el encabezado <code>Authorization</code> con
        el valor <code>Bearer TU_CLAVE</code>. Cambia <code>TU_CLAVE</code> por la clave completa.
      </p>
      <p>
        <strong>En los programas que usan un archivo de configuración</strong>, como Cursor, suele ser así. En VS Code,
        escribe <code>servers</code> en lugar de <code>mcpServers</code>.
      </p>
      <CodeBlock label="mcp.json">{`
{
  "mcpServers": {
    "mensaju": {
      "type": "http",
      "url": "{API}/mcp",
      "headers": { "Authorization": "Bearer TU_CLAVE" }
    }
  }
}`}</CodeBlock>
      <p>
        <strong>En Claude, en la web o en la aplicación:</strong> en los ajustes de conectores, agrega un conector
        personalizado y pega la dirección del servidor. Como forma de inicio de sesión elige <strong>API key</strong>,
        pega la clave y envíala como <strong>Authorization: Bearer</strong>. Si no ves esa opción, elige{" "}
        <strong>No sign-in</strong> y agrega el encabezado en <strong>Request headers</strong>. En los planes Team y
        Enterprise lo agrega un propietario de la organización en Claude, y todo el equipo usa la misma clave.
      </p>
      <p>
        <strong>En Claude Code:</strong>
      </p>
      <CodeBlock label="Terminal">{`claude mcp add --transport http mensaju {API}/mcp --header "Authorization: Bearer TU_CLAVE"`}</CodeBlock>
      <p>Los asistentes que solo aceptan iniciar sesión con OAuth, como ChatGPT, todavía no se pueden conectar.</p>

      <h3 className="ruta">Qué puede hacer</h3>
      <Fields
        title="Herramienta"
        rows={[
          ["get_account", "Ver qué cuenta está conectada, si está verificada, su país y zona horaria, su enlace público y qué permisos tiene la clave."],
          ["list_conversations", "Ver las conversaciones, o buscarlas por nombre, teléfono o texto."],
          ["get_messages", "Leer una conversación. De los archivos solo ve datos como el tipo y el nombre."],
          ["search_messages", "Buscar un texto dentro de una conversación."],
          ["mark_as_read", "Marcar como leído lo que escribió el cliente."],
          ["reply", "Responder en una conversación."],
          ["start_conversation", "Escribirle a un cliente por su teléfono, correo o documento."],
          ["edit_message", "Corregir un mensaje de la cuenta, hasta 15 minutos después de enviarlo."],
        ]}
      />
      <p className="nota">
        Revisa cada mensaje antes de aprobarlo: le llega al cliente de inmediato. Un cliente puede escribir textos que
        intenten darle órdenes a la IA. Se los entregamos marcados como datos, pero eso no lo evita siempre, así que no
        permitas envíos sin confirmación. El asistente que conectes recibe el contenido de las conversaciones que lee.
      </p>
    </section>
  );
}
