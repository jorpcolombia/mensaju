"use client";

import { useAuth } from "@clerk/nextjs";
import type { Conversation, Label } from "@messages/shared-types";
import Link from "next/link";
import { useState } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { forgetLabels } from "../lib/teamTools";
import { TagIcon } from "./Icons";
import { LabelChip } from "./LabelChip";
import { Popover } from "./Popover";
import { useT } from "./I18n";

/** The labels of a thread, and a menu to change them. The customer never sees them. */
export function ConversationLabels({
  conversation,
  labels,
  canManage,
  onSaved,
}: {
  conversation: Conversation;
  /** Every label the user can see, by id. */
  labels: Map<string, Label>;
  canManage: boolean;
  onSaved: () => Promise<void>;
}) {
  const t = useT();
  const { getToken } = useAuth();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const own = [...labels.values()].filter((l) => l.accountId === conversation.accountId);
  const current = (conversation.labelIds ?? []).flatMap((id) => labels.get(id) ?? []);

  async function toggle(label: Label) {
    const ids = conversation.labelIds ?? [];
    const next = ids.includes(label.id) ? ids.filter((id) => id !== label.id) : [...ids, label.id];
    setError(null);
    try {
      await apiFetch(`/conversations/${conversation.id}/labels`, await getToken(), {
        method: "PUT",
        body: JSON.stringify({ labelIds: next }),
      });
      await onSaved();
    } catch (err) {
      forgetLabels();
      setError(friendlyError(t, err, t("No pudimos guardar las etiquetas. Inténtalo de nuevo.")));
    }
  }

  return (
    <div className="etiquetas-hilo">
      {current.map((label) => (
        <LabelChip key={label.id} label={label} />
      ))}
      <button
        type="button"
        className="btn small"
        aria-expanded={Boolean(anchor)}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
      >
        <TagIcon /> {current.length ? t("Etiquetas") : t("Etiquetar")}
      </button>
      {error && <span className="error-texto">{error}</span>}
      {anchor && (
        <Popover anchor={anchor} align="right" label={t("Etiquetas")} onClose={() => setAnchor(null)}>
          <div className="menu-etiquetas">
            {own.length === 0 && <p className="muted">{t("Esta cuenta aún no tiene etiquetas.")}</p>}
            {own.map((label) => (
              <label key={label.id} className="opcion">
                <input
                  type="checkbox"
                  checked={conversation.labelIds?.includes(label.id) ?? false}
                  onChange={() => void toggle(label)}
                />
                <LabelChip label={label} />
              </label>
            ))}
            {canManage && (
              <Link href={`/panel/accounts/${conversation.accountId}/labels`}>{t("Administrar etiquetas")}</Link>
            )}
          </div>
        </Popover>
      )}
    </div>
  );
}
