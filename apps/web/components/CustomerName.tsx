"use client";

import { useAuth } from "@clerk/nextjs";
import type { Conversation } from "@messages/shared-types";
import { useState } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { useT } from "./I18n";

/** Lets the team name the customer of a thread. The customer never sees it. */
export function CustomerName({ conversation, onSaved }: { conversation: Conversation; onSaved: () => Promise<void> }) {
  const t = useT();
  const { getToken } = useAuth();
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (name === null) {
    return (
      <button type="button" className="btn small" onClick={() => setName(conversation.customerName ?? "")}>
        {conversation.customerName ? t("Cambiar nombre") : t("Poner nombre")}
      </button>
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
          await apiFetch(`/conversations/${conversation.id}`, await getToken(), {
            method: "PATCH",
            body: JSON.stringify({ customerName: name.trim() || null }),
          });
          await onSaved();
          setName(null);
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
      <button className="btn small primary" disabled={busy}>
        {busy ? t("Guardando…") : t("Guardar nombre")}
      </button>
      <button type="button" className="btn small" onClick={() => setName(null)}>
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
