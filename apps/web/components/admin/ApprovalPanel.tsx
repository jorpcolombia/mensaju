"use client";

import type { Text } from "../../lib/i18n";
import { useAuth } from "@clerk/nextjs";
import type { ApprovalAuditLogEntry, ApprovalDecision, ApprovalStatus } from "@messages/shared-types";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import { friendlyError } from "../../lib/errors";
import { formatDateTime } from "../../lib/labels";
import { PLAN_LABELS } from "../../lib/plans";
import { STATUS_LABELS, StatusBadge } from "../StatusBadge";
import { PlanPanel } from "./PlanPanel";
import { useT } from "../I18n";

const ACTIONS: { action: ApprovalDecision; label: Text; allowedFrom: ApprovalStatus[] }[] = [
  { action: "approve", label: "Verificar", allowedFrom: ["pending", "rejected", "suspended"] },
  { action: "reject", label: "No aprobar", allowedFrom: ["pending", "approved", "suspended"] },
  { action: "suspend", label: "Suspender", allowedFrom: ["pending", "approved", "rejected"] },
  { action: "reinstate", label: "Volver a «Sin verificar»", allowedFrom: ["rejected", "suspended"] },
];

const ACTION_LABELS: Record<ApprovalAuditLogEntry["action"], Text> = {
  request: "Pidió verificación",
  approve: "Verificada",
  reject: "No aprobada",
  suspend: "Suspendida",
  reinstate: "Reactivada sin verificar",
  plan: "Cambio de plan",
};

/**
 * The reviewer's side of verification, shared by organizations and individual accounts:
 * the open request, the four decisions with an optional note, the plan and the audit trail.
 * `basePath` is e.g. `/admin/organizations/<id>`; `onDecided` lets the page reload itself.
 */
export function ApprovalPanel({
  basePath,
  status,
  requestedAt,
  requestNote,
  decisionNote,
  onDecided,
}: {
  basePath: string;
  status: ApprovalStatus;
  requestedAt?: string;
  requestNote?: string;
  decisionNote?: string;
  onDecided: () => void | Promise<void>;
}) {
  const t = useT();
  const { getToken } = useAuth();
  const [note, setNote] = useState("");
  const [entries, setEntries] = useState<ApprovalAuditLogEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadLog = useCallback(async () => {
    const { entries } = await apiFetch<{ entries: ApprovalAuditLogEntry[] }>(`${basePath}/audit-log`, await getToken());
    setEntries(entries);
  }, [basePath, getToken]);

  useEffect(() => {
    loadLog().catch((err) => setError(friendlyError(t, err)));
  }, [t, loadLog, status, requestedAt]);

  async function act(action: ApprovalDecision) {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`${basePath}/${action}`, await getToken(), {
        method: "POST",
        body: JSON.stringify({ note: note.trim() || undefined }),
      });
      setNote("");
      await onDecided();
      await loadLog();
    } catch (err) {
      setError(friendlyError(t, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section>
        <h2>{t("Solicitud")}</h2>
        <p className="insignias">
          <StatusBadge status={status} />
          {status === "pending" && requestedAt && (
            <span className="badge">{t("Pidió verificación el {0}", formatDateTime(t, requestedAt))}</span>
          )}
        </p>
        {status === "pending" && requestedAt && <p className="nota">{requestNote || t("No dejó ninguna nota.")}</p>}
        {decisionNote && <p className="muted">{t("Nota de la última decisión: {0}", decisionNote)}</p>}

        <h3>{t("Decisión")}</h3>
        <div className="stack">
          <label className="field">
            <span>{t("Nota para quien pidió la verificación (opcional)")}</span>
            <textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
            <small>{t("La recibe en el correo con la decisión.")}</small>
          </label>
          <div className="row">
            {ACTIONS.filter((a) => a.allowedFrom.includes(status)).map(({ action, label }) => (
              <button
                key={action}
                className={action === "approve" ? "btn primary" : action === "reinstate" ? "btn" : "btn danger"}
                disabled={busy}
                onClick={() => void act(action)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <p className="alert" role="alert" style={{ marginTop: 16 }}>
            {error}
          </p>
        )}
      </section>

      <PlanPanel basePath={basePath} onChanged={loadLog} />

      <section>
        <h2>{t("Historial")}</h2>
        {entries.length === 0 && (
          <p className="muted">{t("Todavía no hay solicitudes, decisiones ni cambios de plan.")}</p>
        )}
        {entries.length > 0 && (
          <ul className="lista">
            {entries.map((e) => (
              <li key={e.id}>
                <div className="crece">
                  <strong>
                    {e.newPlan ? t("Cambio a {0}", t(PLAN_LABELS[e.newPlan])) : t(ACTION_LABELS[e.action])}
                  </strong>
                  {e.previousStatus !== e.newStatus && (
                    <span className="muted"> · {t("antes: {0}", t(STATUS_LABELS[e.previousStatus]))}</span>
                  )}
                  {e.note && <div>{e.note}</div>}
                </div>
                <time className="muted" dateTime={e.createdAt}>
                  {formatDateTime(t, e.createdAt)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
