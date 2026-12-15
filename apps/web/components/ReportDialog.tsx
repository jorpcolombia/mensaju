"use client";

import type { GetConversationResponse, ReportConversationRequest, ReportReason } from "@messages/shared-types";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import type { Text } from "../lib/i18n";
import { CloseIcon } from "./Icons";
import { useT } from "./I18n";

const REASONS: [ReportReason, Text][] = [
  ["spam", "Mensajes que no pedí (spam)"],
  ["scam", "Fraude o engaño"],
  ["offensive", "Contenido ofensivo o amenazas"],
  ["other", "Otro motivo"],
];

/** Tells the platform's team that an account misbehaves, with its last messages. */
export function ReportDialog({
  conversationId,
  accountName,
  getToken,
  onDone,
  onClose,
}: {
  conversationId: string;
  accountName: string;
  getToken: () => Promise<string | null>;
  onDone: (result: GetConversationResponse) => void;
  onClose: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [block, setBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ref.current!.showModal();
  }, []);

  async function send() {
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      const body: ReportConversationRequest = { reason, note: note.trim() || undefined, block };
      const result = await apiFetch<GetConversationResponse>(`/conversations/${conversationId}/report`, await getToken(), {
        method: "POST",
        body: JSON.stringify(body),
      });
      onDone(result);
      ref.current?.close();
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos enviar el reporte. Inténtalo de nuevo.")));
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="reportar-titulo" onClose={onClose}>
      <header>
        <h2 id="reportar-titulo">{t("Reportar a {0}", accountName)}</h2>
        <button type="button" className="redondo" aria-label={t("Cerrar")} onClick={() => ref.current!.close()}>
          <CloseIcon />
        </button>
      </header>
      <div className="dialogo-cuerpo">
        <p className="muted">
          {t("El equipo de Mensaju verá tu reporte y los últimos mensajes de esta conversación. La cuenta no sabrá que la reportaste.")}
        </p>
        <fieldset>
          <legend>{t("¿Qué pasó?")}</legend>
          {REASONS.map(([value, label]) => (
            <label key={value} className="opcion">
              <input type="radio" name="motivo" checked={reason === value} onChange={() => setReason(value)} />
              {t(label)}
            </label>
          ))}
        </fieldset>
        <label className="stack">
          <span>{t("Cuéntanos más (opcional)")}</span>
          <textarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <label className="opcion">
          <input type="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} />
          {t("Bloquear también a esta cuenta")}
        </label>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
      </div>
      <footer>
        <button type="button" className="btn" onClick={() => ref.current!.close()}>
          {t("Cancelar")}
        </button>
        <button type="button" className="btn danger" disabled={!reason || busy} onClick={() => void send()}>
          {busy ? t("Enviando…") : t("Reportar")}
        </button>
      </footer>
    </dialog>
  );
}
