"use client";

import type { ApprovalStatus } from "@messages/shared-types";
import { useState } from "react";

const EXPLANATION: Record<ApprovalStatus, string> = {
  pending:
    "Not verified yet. Until a platform reviewer approves it, it can send up to 20 messages per hour and is not listed in the directory customers browse.",
  approved: "Verified. No hourly limit, and listed in the directory customers browse.",
  rejected: "The reviewers did not approve it. Fix what they mention below and ask again.",
  suspended: "Suspended by the reviewers: it cannot send messages. Contact support to be reinstated.",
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
  /** What is being verified, e.g. "this organization". */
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
      <h2>Verification</h2>
      <p>
        <span className={`badge ${status}`}>{status}</span>{" "}
        {waiting && <span className="badge">review requested {new Date(requestedAt!).toLocaleDateString()}</span>}
      </p>
      <p className="muted">{EXPLANATION[status]}</p>
      {decisionNote && (status === "rejected" || status === "suspended" || status === "approved") && (
        <p>
          <strong>Note from the reviewers:</strong> {decisionNote}
        </p>
      )}
      {waiting && <p>Your request is in the queue. We will email you when it is decided.</p>}
      {canAsk && (
        <div className="stack">
          <textarea
            placeholder={`Tell the reviewers about ${subject}: who you are, your website, what you will send.`}
            value={note}
            maxLength={2000}
            onChange={(e) => setNote(e.target.value)}
          />
          <div>
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onRequest(note.trim());
                  setNote("");
                } finally {
                  setBusy(false);
                }
              }}
            >
              {status === "rejected" ? "Ask for another review" : "Request verification"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
