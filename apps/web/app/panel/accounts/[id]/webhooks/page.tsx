"use client";

import {
  WEBHOOK_EVENTS,
  type CreateWebhookResponse,
  type ListWebhookDeliveriesResponse,
  type ListWebhooksResponse,
  type Webhook,
  type WebhookDelivery,
  type WebhookEvent,
} from "@messages/shared-types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { useT } from "../../../../../components/I18n";
import type { Text } from "../../../../../lib/i18n";
import { formatDateTime } from "../../../../../lib/labels";

const EVENT_LABELS: Record<WebhookEvent, Text> = {
  "message.created": "Mensaje nuevo, del cliente o del equipo",
  "message.updated": "Mensaje editado o eliminado",
  "conversation.read": "El cliente leyó los mensajes",
  "conversation.accepted": "El cliente aceptó la solicitud",
  "conversation.blocked": "El cliente bloqueó la cuenta",
  "conversation.unblocked": "El cliente desbloqueó la cuenta",
  "conversation.labeled": "El equipo cambió las etiquetas de una conversación",
  "poll.voted": "Alguien votó en una encuesta",
  "conversation.disappearing": "Se activaron o apagaron los mensajes temporales",
  "note.created": "Alguien del equipo dejó una nota interna",
  "link.visited": "Alguien abrió la conversación desde el enlace",
};

function EventBoxes({ value, onChange }: { value: WebhookEvent[]; onChange: (events: WebhookEvent[]) => void }) {
  const t = useT();
  return (
    <div className="stack" role="group" aria-label={t("Eventos")}>
      {WEBHOOK_EVENTS.map((event) => (
        <label key={event} className="opcion">
          <input
            type="checkbox"
            checked={value.includes(event)}
            onChange={(e) => onChange(e.target.checked ? [...value, event] : value.filter((v) => v !== event))}
          />
          <span>
            {t(EVENT_LABELS[event])} <code className="muted">{event}</code>
          </span>
        </label>
      ))}
    </div>
  );
}

export default function AccountWebhooksPage() {
  const t = useT();
  const { account, path, call, run, fail, setMessage } = useAccountSettings();
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<WebhookEvent[]>(["message.created"]);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [deliveries, setDeliveries] = useState<{ id: string; list: WebhookDelivery[] } | null>(null);

  async function load() {
    setWebhooks((await call<ListWebhooksResponse>(`${path}/webhooks`)).webhooks);
  }
  useEffect(() => {
    load().catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function showDeliveries(id: string) {
    if (deliveries?.id === id) return setDeliveries(null);
    const { deliveries: list } = await call<ListWebhookDeliveriesResponse>(`${path}/webhooks/${id}/deliveries`);
    setDeliveries({ id, list });
  }

  return (
    <section>
      <h2>{t("Webhooks")}</h2>
      <p className="muted">
        {t(
          "Mensaju avisa a tu servidor, con un POST firmado, de lo que pasa en las conversaciones de esta cuenta: así no tienes que preguntar cada rato si hay mensajes nuevos.",
        )}{" "}
        {account.organizationId && (
          <Link href={`/panel/organizations/${account.organizationId}/api#webhooks`}>{t("Ver la documentación")}</Link>
        )}
      </p>
      {newSecret && (
        <div className="secreto" role="status">
          <strong>{t("Copia ahora el secreto. Con él compruebas que cada aviso viene de Mensaju; no lo volveremos a mostrar.")}</strong>
          <code>{newSecret}</code>
          <div className="row">
            <button className="btn small primary" onClick={() => void navigator.clipboard?.writeText(newSecret)}>
              {t("Copiar secreto")}
            </button>
            <button className="btn small" onClick={() => setNewSecret(null)}>
              {t("Ya lo guardé")}
            </button>
          </div>
        </div>
      )}

      {webhooks.map((hook) => (
        <div key={hook.id} className="webhook">
          <div className="row">
            <code className="recorta">{hook.url}</code>
            <span className={hook.enabled ? "badge approved" : "badge suspended"}>
              {hook.enabled
                ? t("Activo")
                : hook.disabledReason === "failures"
                  ? t("Apagado por fallos")
                  : t("Apagado")}
            </span>
          </div>
          <p className="muted">
            {hook.lastSuccessAt && t("Última entrega: {0}", formatDateTime(t, hook.lastSuccessAt))}
            {hook.lastSuccessAt && hook.lastFailureAt && " · "}
            {hook.lastFailureAt && t("Último fallo: {0}", formatDateTime(t, hook.lastFailureAt))}
            {!hook.lastSuccessAt && !hook.lastFailureAt && t("Todavía no ha recibido nada.")}
          </p>
          <EventBoxes
            value={hook.events}
            onChange={(next) => {
              if (!next.length) return;
              void run(async () => {
                await call(`${path}/webhooks/${hook.id}`, "PATCH", { events: next });
                await load();
              }, t("Eventos guardados."));
            }}
          />
          <div className="row">
            <button
              className="btn small"
              onClick={() =>
                void (async () => {
                  setMessage(null);
                  try {
                    const result = await call<{ ok: boolean; statusCode?: number; error?: string }>(
                      `${path}/webhooks/${hook.id}/test`,
                      "POST",
                    );
                    await load();
                    // Not through run(): what the server answered says more than a generic error.
                    setMessage(
                      result.ok
                        ? { text: t("Tu servidor recibió la prueba.") }
                        : {
                            text: t("Tu servidor no aceptó la prueba: {0}", result.error ?? `HTTP ${result.statusCode}`),
                            error: true,
                          },
                    );
                  } catch (err) {
                    fail(err);
                  }
                })()
              }
            >
              {t("Enviar una prueba")}
            </button>
            <button className="btn small" onClick={() => void showDeliveries(hook.id).catch(fail)}>
              {deliveries?.id === hook.id ? t("Ocultar entregas") : t("Ver entregas")}
            </button>
            <button
              className="btn small"
              onClick={() =>
                void run(async () => {
                  await call(`${path}/webhooks/${hook.id}`, "PATCH", { enabled: !hook.enabled });
                  await load();
                }, hook.enabled ? t("Webhook apagado.") : t("Webhook encendido."))
              }
            >
              {hook.enabled ? t("Apagar") : t("Encender")}
            </button>
            <button
              className="btn small danger"
              onClick={() => {
                if (window.confirm(t("¿Eliminar el webhook de {0}? Tu servidor dejará de recibir avisos.", hook.url))) {
                  void run(async () => {
                    await call(`${path}/webhooks/${hook.id}`, "DELETE");
                    await load();
                  }, t("Webhook eliminado."));
                }
              }}
            >
              {t("Eliminar")}
            </button>
          </div>
          {deliveries?.id === hook.id && (
            <div className="tabla">
              {deliveries.list.length === 0 ? (
                <p className="muted">{t("No hay entregas en los últimos 7 días.")}</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>{t("Cuándo")}</th>
                      <th>{t("Evento")}</th>
                      <th>{t("Respuesta")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveries.list.map((d) => (
                      <tr key={d.id}>
                        <td className="muted">{formatDateTime(t, d.createdAt)}</td>
                        <td>
                          <code>{d.event}</code>
                        </td>
                        <td className={d.ok ? undefined : "error-texto"}>
                          {d.ok ? `HTTP ${d.statusCode}` : (d.error ?? `HTTP ${d.statusCode}`)} · {d.durationMs} ms
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      ))}

      <h3>{t("Agregar un webhook")}</h3>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const created = await call<CreateWebhookResponse>(`${path}/webhooks`, "POST", { url: url.trim(), events });
            setNewSecret(created.secret);
            setUrl("");
            await load();
          });
        }}
      >
        <label className="field">
          <span>{t("Dirección de tu servidor")}</span>
          <input type="url" inputMode="url" value={url} placeholder="https://" onChange={(e) => setUrl(e.target.value)} />
          <small>{t("Con https. Debe responder 2xx en menos de 10 segundos; si no, lo intentamos de nuevo varias veces.")}</small>
        </label>
        <EventBoxes value={events} onChange={setEvents} />
        <div>
          <button className="btn primary" disabled={!url.trim() || events.length === 0}>
            {t("Agregar webhook")}
          </button>
        </div>
      </form>
    </section>
  );
}
