"use client";

import type { ApprovalStatus } from "@messages/shared-types";
import { useState } from "react";
import { formatDate } from "../lib/labels";

const EXPLANATION: Record<ApprovalStatus, string> = {
  pending:
    "Hasta que la verifiquemos puede enviar 20 mensajes por hora y no aparece en el directorio de los clientes.",
  approved: "Tiene el sello, aparece en el directorio de los clientes y envía mensajes sin límite por hora.",
  rejected: "No la aprobamos. Corrige lo que dice la nota y pide otra revisión.",
  suspended: "Está suspendida y no puede enviar mensajes. Escribe a soporte para reactivarla.",
};

/**
 * Where an organization admin / account owner sees the verification state and asks the
 * platform reviewers to verify them. `onRequest` should POST the request and reload.
 */
export function VerificationCard({
  subject,
  status,
  requestedAt,
  decisionNote,
  canRequest,
  onRequest,
}: {
  /** What is being verified, e.g. "tu organización". */
  subject: string;
  status: ApprovalStatus;
  requestedAt?: string;
  decisionNote?: string;
  canRequest: boolean;
  onRequest: (note: string) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const waiting = status === "pending" && Boolean(requestedAt);
  const canAsk = canRequest && (status === "rejected" || (status === "pending" && !requestedAt));

  return (
    <section>
      <h2>Verificación</h2>
      <p>{EXPLANATION[status]}</p>
      {decisionNote && status !== "pending" && (
        <p className="nota">
          <strong>Nota de la revisión:</strong> {decisionNote}
        </p>
      )}
      {waiting && (
        <p className="nota">
          En revisión desde el {formatDate(requestedAt!)}. Te avisaremos por correo cuando haya una decisión.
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
            <span>Cuéntanos sobre {subject}</span>
            <textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
            <small>A qué se dedica, su sitio web y qué mensajes va a enviar.</small>
          </label>
          <div>
            <button className="btn primary" disabled={busy}>
              {status === "rejected" ? "Pedir otra revisión" : "Pedir verificación"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
