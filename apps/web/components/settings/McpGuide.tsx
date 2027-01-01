"use client";

import type { ReactNode } from "react";
import { CodeBlock } from "../CodeBlock";
import { Fields } from "./Fields";
import { useT } from "../I18n";

/**
 * How to connect an AI assistant (any MCP client) to an account, shown in the organization's API docs and
 * in each account's settings. `children` says where to create the key from there. Goes inside `.docs`.
 */
export function McpGuide({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <section id="mcp">
      <h2>{t("IA y MCP")}</h2>
      <p>
        {t(
          "Conecta tu asistente de inteligencia artificial a una cuenta y pídele, por ejemplo, «¿qué clientes están esperando respuesta?» o «respóndele a Laura que su pedido sale mañana». Sirve con los asistentes compatibles con MCP, un estándar para conectar la IA con otros servicios.",
        )}
      </p>
      <CodeBlock label={t("Dirección del servidor")}>{`{API}/mcp`}</CodeBlock>

      <h3 className="ruta">{t("1. Crea una clave para tu asistente")}</h3>
      <p>
        {children}{" "}
        {t(
          "Crea una clave solo para esto, para poder revocarla sin afectar lo demás. Los permisos deciden qué puede hacer:",
        )}
      </p>
      <Fields
        title={t("Permiso")}
        rows={[
          ["messages:read", t("Leer mensajes: ver y buscar conversaciones, leerlas y marcarlas como leídas.")],
          [
            "messages:send",
            t(
              "Enviar mensajes: responder, escribirle a un cliente, editar un mensaje recién enviado y usar las listas de difusión.",
            ),
          ],
        ]}
      />
      <p>{t("Para que solo consulte, sin escribirle a nadie, marca únicamente «Leer mensajes».")}</p>

      <h3 className="ruta">{t("2. Conéctala")}</h3>
      <p>
        {t.rich(
          "Agrega un servidor MCP en tu asistente con la dirección de arriba y el encabezado {0} con el valor {1}. Cambia {2} por la clave completa.",
          <code>Authorization</code>,
          <code>Bearer {t("TU_CLAVE")}</code>,
          <code>{t("TU_CLAVE")}</code>,
        )}
      </p>
      <p>
        {t.rich(
          "{0}, como Cursor, suele ser así. En VS Code, escribe {1} en lugar de {2}.",
          <strong>{t("En los programas que usan un archivo de configuración")}</strong>,
          <code>servers</code>,
          <code>mcpServers</code>,
        )}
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
        {t.rich(
          "{0} en los ajustes de conectores, agrega un conector personalizado y pega la dirección del servidor. Como forma de inicio de sesión elige {1}, pega la clave y envíala como {2}. Si no ves esa opción, elige {3} y agrega el encabezado en {4}. En los planes Team y Enterprise lo agrega un propietario de la organización en Claude, y todo el equipo usa la misma clave.",
          <strong>{t("En Claude, en la web o en la aplicación:")}</strong>,
          <strong>API key</strong>,
          <strong>Authorization: Bearer</strong>,
          <strong>No sign-in</strong>,
          <strong>Request headers</strong>,
        )}
      </p>
      <p>
        <strong>{t("En Claude Code:")}</strong>
      </p>
      <CodeBlock label="Terminal">
        {'claude mcp add --transport http mensaju {API}/mcp --header "Authorization: Bearer TU_CLAVE"'}
      </CodeBlock>
      <p>
        {t("Los asistentes que solo aceptan iniciar sesión con OAuth, como ChatGPT, todavía no se pueden conectar.")}
      </p>

      <h3 className="ruta">{t("Qué puede hacer")}</h3>
      <Fields
        title={t("Herramienta")}
        rows={[
          [
            "get_account",
            t(
              "Ver qué cuenta está conectada, si está verificada, su país y zona horaria, su enlace público y qué permisos tiene la clave.",
            ),
          ],
          ["list_conversations", t("Ver las conversaciones, o buscarlas por nombre, teléfono, texto o el identificador del contacto.")],
          ["get_messages", t("Leer una conversación. De los archivos solo ve datos como el tipo y el nombre, y de las notas de voz, su transcripción.")],
          ["search_messages", t("Buscar un texto dentro de una conversación.")],
          ["list_labels", t("Ver las etiquetas de la cuenta.")],
          ["list_link_visits", t("Ver quién llegó por el enlace de la cuenta, con el mensaje y las UTM que traía.")],
          ["mark_as_read", t("Marcar como leído lo que escribió el cliente.")],
          ["reply", t("Responder en una conversación, con hasta 3 botones si hace falta.")],
          ["start_conversation", t("Escribirle a un cliente por su teléfono, correo o documento, y guardarle tu identificador.")],
          ["edit_message", t("Corregir un mensaje de la cuenta, hasta 15 minutos después de enviarlo.")],
          ["schedule_message", t("Programar un mensaje para más tarde.")],
          ["list_scheduled_messages", t("Ver los mensajes programados de una conversación.")],
          ["cancel_scheduled_message", t("Cancelar un mensaje programado.")],
          ["list_notes", t("Ver las notas internas de una conversación y a quién se puede mencionar.")],
          ["add_note", t("Dejar una nota interna y avisar a alguien del equipo.")],
          ["send_poll", t("Enviar una encuesta al cliente.")],
          ["list_quick_replies", t("Ver las respuestas rápidas del equipo, para responder con ellas.")],
          ["set_conversation_labels", t("Cambiar las etiquetas de una conversación.")],
          [
            "list_broadcast_lists",
            t("Ver las listas de difusión de la cuenta y cuántas personas puede tener cada una según el plan."),
          ],
          ["get_broadcast_list", t("Ver quiénes están en una lista de difusión.")],
          ["create_broadcast_list", t("Crear una lista de difusión, vacía o con personas.")],
          ["rename_broadcast_list", t("Cambiarle el nombre a una lista.")],
          ["delete_broadcast_list", t("Eliminar una lista. Las conversaciones y lo ya enviado no cambian.")],
          [
            "add_to_broadcast_list",
            t("Agregar a una lista, por conversación, teléfono, correo o documento, personas que ya tienen una conversación con la cuenta."),
          ],
          ["remove_from_broadcast_list", t("Quitar personas de una lista. Su conversación no cambia.")],
          [
            "send_to_broadcast_list",
            t(
              "Enviar un mismo mensaje de texto a toda una lista. Cada persona lo recibe en su propia conversación y cuenta como un mensaje del plan.",
            ),
          ],
        ]}
      />
      <p>
        {t(
          "Para ver, crear, cambiar, eliminar o enviarle a una lista, la clave necesita el permiso «Enviar mensajes».",
        )}
      </p>
      <p className="nota">
        {t(
          "Revisa cada mensaje antes de aprobarlo: le llega al cliente de inmediato. Un cliente puede escribir textos que intenten darle órdenes a la IA. Se los entregamos marcados como datos, pero eso no lo evita siempre, así que no permitas envíos sin confirmación. El asistente que conectes recibe el contenido de las conversaciones que lee.",
        )}
      </p>
    </section>
  );
}
