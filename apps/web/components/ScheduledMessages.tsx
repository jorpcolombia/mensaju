"use client";

import {
  MAX_SCHEDULE_AHEAD_MS,
  MIN_SCHEDULE_AHEAD_MS,
  type ListScheduledMessagesResponse,
  type ScheduledMessage,
  type ScheduledMessageResponse,
  type ScheduleMessageRequest,
} from "@messages/shared-types";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { useStableCallback } from "../lib/useLatest";
import { friendlyError } from "../lib/errors";
import { formatDateTime } from "../lib/labels";
import { ClockIcon, CloseIcon } from "./Icons";
import { useT } from "./I18n";

/** "2026-12-16T09:30" for an <input type="datetime-local">, in the browser's zone. */
function toLocalInput(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

/** What the team left to go out later in a thread: a bar above the composer, the list and a dialog to add one. */
export function useScheduled(conversationId: string, getToken: () => Promise<string | null>, enabled: boolean) {
  const [scheduled, setScheduled] = useState<ScheduledMessage[]>([]);
  const token = useStableCallback(getToken);
  const reload = useCallback(async () => {
    const { scheduled: list } = await apiFetch<ListScheduledMessagesResponse>(
      `/conversations/${conversationId}/scheduled`,
      await token(),
    );
    setScheduled(list);
  }, [conversationId, token]);
  useEffect(() => {
    if (!enabled) return;
    setScheduled([]);
    reload().catch(() => {});
  }, [enabled, reload]);
  return { scheduled, reload };
}

export function ScheduleDialog({
  conversationId,
  getToken,
  initialText = "",
  onDone,
  onClose,
}: {
  conversationId: string;
  getToken: () => Promise<string | null>;
  initialText?: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(initialText);
  const [when, setWhen] = useState(() => toLocalInput(new Date(Date.now() + 60 * 60 * 1000)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    ref.current!.showModal();
  }, []);

  const at = when ? new Date(when) : null;
  const ahead = at ? at.getTime() - Date.now() : 0;
  const valid = at && ahead >= MIN_SCHEDULE_AHEAD_MS && ahead <= MAX_SCHEDULE_AHEAD_MS;
  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="programar-titulo" onClose={onClose}>
      <header>
        <h2 id="programar-titulo">{t("Programar mensaje")}</h2>
        <button type="button" className="redondo" aria-label={t("Cerrar")} onClick={() => ref.current!.close()}>
          <CloseIcon />
        </button>
      </header>
      <form
        id="programar-form"
        className="dialogo-cuerpo"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid || !text.trim()) return;
          setBusy(true);
          setError(null);
          try {
            const body: ScheduleMessageRequest = { text: text.trim(), sendAt: at!.toISOString() };
            await apiFetch<ScheduledMessageResponse>(`/conversations/${conversationId}/scheduled`, await getToken(), {
              method: "POST",
              body: JSON.stringify(body),
            });
            onDone();
            ref.current!.close();
          } catch (err) {
            setError(friendlyError(t, err, t("No pudimos programar el mensaje. Inténtalo de nuevo.")));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="stack">
          <span>{t("Mensaje")}</span>
          <textarea className="input" rows={4} maxLength={4096} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <label className="stack">
          <span>{t("Cuándo sale")}</span>
          <input
            className="input"
            type="datetime-local"
            value={when}
            min={toLocalInput(new Date(Date.now() + MIN_SCHEDULE_AHEAD_MS))}
            max={toLocalInput(new Date(Date.now() + MAX_SCHEDULE_AHEAD_MS))}
            onChange={(e) => setWhen(e.target.value)}
          />
          <small className={valid || !when ? "muted" : "error-texto"}>
            {t("De un minuto a 90 días desde ahora, en tu hora local. Cuenta en el plan cuando sale.")}
          </small>
        </label>
        {error && <p className="error-texto">{error}</p>}
      </form>
      <footer>
        <button type="button" className="btn" onClick={() => ref.current!.close()}>
          {t("Cancelar")}
        </button>
        <button form="programar-form" className="btn primary" disabled={!valid || !text.trim() || busy}>
          {t("Programar")}
        </button>
      </footer>
    </dialog>
  );
}

/** The bar that says how many wait, and opens them to cancel one. */
export function ScheduledBar({
  scheduled,
  getToken,
  onChange,
}: {
  scheduled: ScheduledMessage[];
  getToken: () => Promise<string | null>;
  onChange: () => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!scheduled.length) return null;
  const failed = scheduled.filter((s) => s.status === "failed").length;
  const waiting = scheduled.length - failed;
  return (
    <div className="programados">
      <button type="button" className="enlace" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ClockIcon />{" "}
        {waiting === 1 ? t("1 programado") : waiting > 1 ? t("{0} programados", waiting) : null}
        {failed > 0 && (
          <span className="error-texto">
            {waiting > 0 && " · "}
            {failed === 1 ? t("1 no salió") : t("{0} no salieron", failed)}
          </span>
        )}
      </button>
      {open && (
        <ul>
          {scheduled.map((s) => (
            <li key={s.id}>
              <div>
                <small className={s.status === "failed" ? "error-texto" : "muted"}>
                  {s.status === "failed"
                    ? t("No salió ({0})", s.error ?? "error")
                    : t("Sale el {0}", formatDateTime(t, s.sendAt))}
                </small>
                <p>{s.text}</p>
              </div>
              <button
                type="button"
                className="btn small"
                onClick={async () => {
                  setError(null);
                  try {
                    await apiFetch(`/scheduled/${s.id}`, await getToken(), { method: "DELETE" });
                    onChange();
                  } catch (err) {
                    setError(friendlyError(t, err, t("No pudimos cancelarlo. Inténtalo de nuevo.")));
                  }
                }}
              >
                {s.status === "failed" ? t("Descartar") : t("Cancelar")}
              </button>
            </li>
          ))}
          {error && <li className="error-texto">{error}</li>}
        </ul>
      )}
    </div>
  );
}
