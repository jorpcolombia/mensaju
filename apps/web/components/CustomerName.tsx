"use client";

import { useAuth } from "@clerk/nextjs";
import type { Conversation, UpdateConversationRequest } from "@messages/shared-types";
import { useState } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { useT } from "./I18n";

/**
 * Lets the team name the customer of a thread and give them the account's own identifier (a
 * customer code…), to find them by it later. The customer sees neither.
 */
export function CustomerName({ conversation, onSaved }: { conversation: Conversation; onSaved: () => Promise<void> }) {
  const t = useT();
  const { getToken } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [externalId, setExternalId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!editing) {
    return (
      <>
        {conversation.externalId && (
          <span className="muted" title={t("Identificador del contacto")}>
            {t("ID {0}", conversation.externalId)}
          </span>
        )}
        <button
          type="button"
          className="btn small"
          onClick={() => {
            setName(conversation.customerName ?? "");
            setExternalId(conversation.externalId ?? "");
            setEditing(true);
          }}
        >
          {conversation.customerName || conversation.externalId ? t("Editar contacto") : t("Poner nombre")}
        </button>
      </>
    );
  }

  return (
    <form
      className="nombrar"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          const change: UpdateConversationRequest = {
            customerName: name.trim() || null,
            externalId: externalId.trim() || null,
          };
          await apiFetch(`/conversations/${conversation.id}`, await getToken(), {
            method: "PATCH",
            body: JSON.stringify(change),
          });
          await onSaved();
          setEditing(false);
        } catch (err) {
          setError(friendlyError(t, err, t("No pudimos guardar el nombre. Inténtalo de nuevo.")));
        } finally {
          setBusy(false);
        }
      }}
    >
      <input
        className="input"
        aria-label={t("Nombre del cliente, solo lo ve tu equipo")}
        placeholder={t("Nombre del cliente")}
        value={name}
        maxLength={120}
        autoFocus
        onChange={(e) => setName(e.target.value)}
      />
      <input
        className="input"
        aria-label={t("Identificador del contacto, solo lo ve tu equipo")}
        placeholder={t("Identificador (código de cliente…)")}
        value={externalId}
        maxLength={64}
        onChange={(e) => setExternalId(e.target.value)}
      />
      <button className="btn small primary" disabled={busy}>
        {busy ? t("Guardando…") : t("Guardar")}
      </button>
      <button type="button" className="btn small" onClick={() => setEditing(false)}>
        {t("Cancelar")}
      </button>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
