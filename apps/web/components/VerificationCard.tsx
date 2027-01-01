"use client";

import type { Text } from "../lib/i18n";
import type { ApprovalStatus } from "@messages/shared-types";
import { useState } from "react";
import { formatDate } from "../lib/labels";
import { useT } from "./I18n";

const EXPLANATION: Record<ApprovalStatus, Text> = {
  pending: "Hasta que la verifiquemos puede enviar 20 mensajes por hora y no aparece en el directorio de los clientes.",
  approved: "Tiene el sello, puede aparecer en el directorio de los clientes y envía mensajes sin límite por hora.",
  rejected: "No la aprobamos. Corrige lo que dice la nota y pide otra revisión.",
  suspended: "Está suspendida y no puede enviar mensajes. Escribe a soporte para reactivarla.",
};

/**
 * Where an organization admin / account owner sees the verification state and asks the
 * platform reviewers to verify them. `onRequest` should POST the request and reload.
 */
export function VerificationCard({
  about,
  status,
  requestedAt,
  decisionNote,
  canRequest,
  onRequest,
}: {
  /** Asks about what is being verified. */
  about: Text;
  status: ApprovalStatus;
  requestedAt?: string;
  decisionNote?: string;
  canRequest: boolean;
  onRequest: (note: string) => Promise<void>;
}) {
  const t = useT();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const waiting = status === "pending" && Boolean(requestedAt);
  const canAsk = canRequest && (status === "rejected" || (status === "pending" && !requestedAt));

  return (
    <section>
      <h2>{t("Verificación")}</h2>
      <p>{t(EXPLANATION[status])}</p>
      {decisionNote && status !== "pending" && (
        <p className="nota">
          <strong>{t("Nota de la revisión:")}</strong> {decisionNote}
        </p>
      )}
      {waiting && (
        <p className="nota">
          {t(
            "En revisión desde el {0}. Te avisaremos por correo cuando haya una decisión.",
            formatDate(t, requestedAt!),
          )}
        </p>
      )}
      {canAsk && (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await onRequest(note.trim());
              setNote("");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="field">
            <span>{t(about)}</span>
            <textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
            <small>{t("A qué se dedica, su sitio web y qué mensajes va a enviar.")}</small>
          </label>
          <div>
            <button className="btn primary" disabled={busy}>
              {status === "rejected" ? t("Pedir otra revisión") : t("Pedir verificación")}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
