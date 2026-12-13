"use client";

import { useAuth } from "@clerk/nextjs";
import type { IdentifierType, MyAccount, SendMessageResponse } from "@messages/shared-types";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";

const ID_TYPES: { value: IdentifierType; label: string; inputType: string; example: string }[] = [
  { value: "phone", label: "Teléfono", inputType: "tel", example: "Con indicativo: +57 300 123 4567" },
  { value: "email", label: "Correo", inputType: "email", example: "Por ejemplo: laura@correo.com" },
  { value: "govId", label: "Documento", inputType: "text", example: "Cédula, pasaporte u otro documento" },
];

/** Staff form that messages a customer by identifier, opening (or creating) the thread. */
export function NewMessage({ accounts, onSent }: { accounts: MyAccount[]; onSent: () => void }) {
  const { getToken } = useAuth();
  const router = useRouter();
  const [fromAccountId, setFromAccountId] = useState(accounts[0]?.id ?? "");
  const [idType, setIdType] = useState<IdentifierType>("phone");
  const [idValue, setIdValue] = useState("");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = ID_TYPES.find((t) => t.value === idType)!;

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const { message } = await apiFetch<SendMessageResponse>("/messages", await getToken(), {
        method: "POST",
        body: JSON.stringify({
          accountId: fromAccountId,
          customer: { type: idType, value: idValue.trim(), name: name.trim() || undefined },
          text,
        }),
      });
      onSent();
      router.push(`/conversations/${message.conversationId}`);
    } catch (err) {
      setError(friendlyError(err, "No pudimos enviar el mensaje. Revisa el dato del cliente e inténtalo de nuevo."));
      setBusy(false);
    }
  }

  return (
    <form
      className="nuevo"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <label className="field">
        <span>Desde la cuenta</span>
        <select value={fromAccountId} onChange={(e) => setFromAccountId(e.target.value)}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Buscar al cliente por</span>
        <select value={idType} onChange={(e) => setIdType(e.target.value as IdentifierType)}>
          {ID_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>{selected.label} del cliente</span>
        <input type={selected.inputType} value={idValue} onChange={(e) => setIdValue(e.target.value)} />
        <small>{selected.example}</small>
      </label>
      <label className="field">
        <span>Nombre (opcional)</span>
        <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <small>Solo lo ve tu equipo. Sirve para encontrar la conversación.</small>
      </label>
      <label className="field">
        <span>Mensaje</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <button className="btn primary" disabled={busy || !fromAccountId || !idValue.trim() || !text.trim()}>
        {busy ? "Enviando…" : "Enviar mensaje"}
      </button>
    </form>
  );
}
