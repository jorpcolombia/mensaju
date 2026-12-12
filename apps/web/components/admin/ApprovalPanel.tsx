"use client";

import { useAuth } from "@clerk/nextjs";
import type {
  ApprovalAuditLogEntry,
  ApprovalDecision,
  ApprovalStatus,
} from "@messages/shared-types";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";

const ACTIONS: { action: ApprovalDecision; label: string; allowedFrom: ApprovalStatus[] }[] = [
  { action: "approve", label: "Approve", allowedFrom: ["pending", "rejected", "suspended"] },
  { action: "reject", label: "Reject", allowedFrom: ["pending", "approved", "suspended"] },
  { action: "suspend", label: "Suspend", allowedFrom: ["pending", "approved", "rejected"] },
  { action: "reinstate", label: "Reinstate (back to pending)", allowedFrom: ["rejected", "suspended"] },
];

/**
 * The reviewer's side of verification, shared by organizations and individual accounts:
 * the open request, the four decisions with an optional note, and the audit trail.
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
  const { getToken } = useAuth();
  const [note, setNote] = useState("");
  const [entries, setEntries] = useState<ApprovalAuditLogEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadLog = useCallback(async () => {
    const { entries } = await apiFetch<{ entries: ApprovalAuditLogEntry[] }>(
      `${basePath}/audit-log`,
      await getToken(),
    );
    setEntries(entries);
  }, [basePath, getToken]);

  useEffect(() => {
    loadLog().catch((err) => setError(String(err)));
  }, [loadLog, status, requestedAt]);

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
      setError(String((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <p>
        Status: <span className={`badge ${status}`}>{status}</span>
      </p>
      {status === "pending" && requestedAt && (
        <div className="card" style={{ display: "block" }}>
          <strong>Verification requested {new Date(requestedAt).toLocaleString()}</strong>
          <p style={{ whiteSpace: "pre-wrap", margin: "6px 0 0" }}>
            {requestNote || <span className="muted">(no note)</span>}
          </p>
        </div>
      )}
      {decisionNote && <p className="muted">Last decision note: {decisionNote}</p>}

      <h2>Decision</h2>
      <div className="stack">
        <textarea
          placeholder="Note for the owner (optional, included in the email they receive)"
          value={note}
          maxLength={2000}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className="row">
          {ACTIONS.map(({ action, label, allowedFrom }) => (
            <button key={action} disabled={busy || !allowedFrom.includes(status)} onClick={() => void act(action)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="alert" role="alert">{error}</p>}

      <h2>History</h2>
      {entries.length === 0 && <p className="muted">Nothing yet.</p>}
      <table>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <td className="muted">{new Date(e.createdAt).toLocaleString()}</td>
              <td>
                <strong>{e.action}</strong> {e.previousStatus} → {e.newStatus}
                <div className="muted">{e.action === "request" ? "by the owner" : "by a reviewer"}</div>
              </td>
              <td>{e.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
