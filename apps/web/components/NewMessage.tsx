"use client";

import type { Text } from "../lib/i18n";
import { useAuth } from "@clerk/nextjs";
import { MAX_REQUEST_MESSAGES, type IdentifierType, type MyAccount, type SendMessageResponse } from "@messages/shared-types";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { useT } from "./I18n";

const ID_TYPES: { value: IdentifierType; label: Text; whose: Text; inputType: string; example: Text }[] = [
  {
    value: "phone",
    label: "Teléfono",
    whose: "Teléfono del cliente",
    inputType: "tel",
    example: "Con indicativo: +57 300 123 4567",
  },
  {
    value: "email",
    label: "Correo",
    whose: "Correo del cliente",
    inputType: "email",
    example: "Por ejemplo: laura@correo.com",
  },
  {
    value: "govId",
    label: "Documento de identidad",
    whose: "Documento de identidad del cliente",
    inputType: "text",
    example: "Cédula, pasaporte u otro documento",
  },
];

/** Staff form that messages a customer by identifier, opening (or creating) the thread. */
export function NewMessage({ accounts, onSent }: { accounts: MyAccount[]; onSent: () => void }) {
  const t = useT();
  const { getToken } = useAuth();
  const router = useRouter();
  const [fromAccountId, setFromAccountId] = useState(accounts[0]?.id ?? "");
  const [idType, setIdType] = useState<IdentifierType>("phone");
  const [idValue, setIdValue] = useState("");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = ID_TYPES.find((type) => type.value === idType)!;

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
      setError(
        friendlyError(t, err, t("No pudimos enviar el mensaje. Revisa el dato del cliente e inténtalo de nuevo.")),
      );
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
        <span>{t("Desde la cuenta")}</span>
        <select value={fromAccountId} onChange={(e) => setFromAccountId(e.target.value)}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>{t("Buscar al cliente por")}</span>
        <select value={idType} onChange={(e) => setIdType(e.target.value as IdentifierType)}>
          {ID_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {t(type.label)}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>{t(selected.whose)}</span>
        <input type={selected.inputType} value={idValue} onChange={(e) => setIdValue(e.target.value)} />
        <small>{t(selected.example)}</small>
      </label>
      {idType === "govId" && (
        <p className="alert" role="note">
          {t(
            "Por documento la persona no recibe ningún aviso, y todavía no hay forma de que confirme que es suyo, así que no podrá ver el mensaje. Si tienes su teléfono o correo, escríbele por ahí.",
          )}
        </p>
      )}
      <label className="field">
        <span>{t("Nombre (opcional)")}</span>
        <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <small>{t("Solo lo ve tu equipo. Sirve para encontrar la conversación.")}</small>
      </label>
      <label className="field">
        <span>{t("Mensaje")}</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} />
        <small>
          {t(
            "Si es la primera vez que le escribes, le llega como solicitud: hasta que responda o la acepte puedes enviarle {0} mensajes.",
            MAX_REQUEST_MESSAGES,
          )}
        </small>
      </label>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <button className="btn primary" disabled={busy || !fromAccountId || !idValue.trim() || !text.trim()}>
        {busy ? t("Enviando…") : t("Enviar mensaje")}
      </button>
    </form>
  );
}
