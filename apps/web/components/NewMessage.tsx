"use client";

import type { Text } from "../lib/i18n";
import { useAuth } from "@clerk/nextjs";
import {
  MAX_REQUEST_MESSAGES,
  type IdentifierType,
  type ListConversationsResponse,
  type MyAccount,
  type SendMessageResponse,
} from "@messages/shared-types";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { BulkMessage } from "./BulkMessage";
import { useT } from "./I18n";

/** How the team names the person: a way to reach them, or the account's own identifier for a contact it has. */
type FindBy = IdentifierType | "externalId";

const ID_TYPES: { value: FindBy; label: Text; whose: Text; inputType: string; example: Text }[] = [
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
    value: "externalId",
    label: "Identificador del contacto",
    whose: "Identificador del contacto",
    inputType: "text",
    example: "El que tu organización le dio: código de cliente, número de afiliado…",
  },
  {
    value: "govId",
    label: "Documento de identidad",
    whose: "Documento de identidad del cliente",
    inputType: "text",
    example: "Cédula, pasaporte u otro documento",
  },
];

/** The conversation of the account's contact with that identifier, if it has one. */
export async function findByExternalId(token: string | null, accountId: string, externalId: string) {
  const params = new URLSearchParams({ accountId, externalId, limit: "1" });
  const { conversations } = await apiFetch<ListConversationsResponse>(`/conversations?${params}`, token);
  return conversations[0] ?? null;
}

/**
 * Staff form that messages a customer by identifier, opening (or creating) the thread, or several
 * at once from a spreadsheet. It writes from the account chosen in the menu; only when that leaves
 * several does it ask which.
 */
export function NewMessage({ accounts, onSent }: { accounts: MyAccount[]; onSent: () => void }) {
  const t = useT();
  const { getToken } = useAuth();
  const router = useRouter();
  const [fromAccountId, setFromAccountId] = useState(accounts[0]?.id ?? "");
  const [many, setMany] = useState(false);
  const [idType, setIdType] = useState<FindBy>("phone");
  const [idValue, setIdValue] = useState("");
  const [name, setName] = useState("");
  const [externalId, setExternalId] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = ID_TYPES.find((type) => type.value === idType)!;

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      let body: Record<string, unknown>;
      if (idType === "externalId") {
        const found = await findByExternalId(token, fromAccountId, idValue.trim());
        if (!found) {
          setError(
            t(
              "Ningún contacto de esta cuenta tiene ese identificador. Escríbele por su teléfono o correo y guárdaselo ahí.",
            ),
          );
          setBusy(false);
          return;
        }
        body = { conversationId: found.id, text };
      } else {
        body = {
          accountId: fromAccountId,
          customer: {
            type: idType,
            value: idValue.trim(),
            name: name.trim() || undefined,
            externalId: externalId.trim() || undefined,
          },
          text,
        };
      }
      const { message } = await apiFetch<SendMessageResponse>("/messages", token, {
        method: "POST",
        body: JSON.stringify(body),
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
    <div className="nuevo">
      {accounts.length > 1 && (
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
      )}
      <div className="segmentos" role="group" aria-label={t("A quién le escribes")}>
        <button type="button" className={many ? "btn small" : "btn small primary"} aria-pressed={!many} onClick={() => setMany(false)}>
          {t("Un contacto")}
        </button>
        <button type="button" className={many ? "btn small primary" : "btn small"} aria-pressed={many} onClick={() => setMany(true)}>
          {t("Varios, desde Excel o CSV")}
        </button>
      </div>
      {many ? (
        <BulkMessage key={fromAccountId} accountId={fromAccountId} onDone={onSent} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <label className="field">
            <span>{t("Buscar al cliente por")}</span>
            <select value={idType} onChange={(e) => setIdType(e.target.value as FindBy)}>
              {ID_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {t(type.label)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t(selected.whose)}</span>
            <input type={selected.inputType} value={idValue} maxLength={idType === "externalId" ? 64 : 320} onChange={(e) => setIdValue(e.target.value)} />
            <small>{t(selected.example)}</small>
          </label>
          {idType === "govId" && (
            <p className="alert" role="note">
              {t(
                "Por documento la persona no recibe ningún aviso, y todavía no hay forma de que confirme que es suyo, así que no podrá ver el mensaje. Si tienes su teléfono o correo, escríbele por ahí.",
              )}
            </p>
          )}
          {idType === "externalId" ? (
            <p className="muted">
              {t("Solo encuentra a contactos a los que ya les guardaste ese identificador en esta cuenta.")}
            </p>
          ) : (
            <>
              <label className="field">
                <span>{t("Nombre (opcional)")}</span>
                <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
                <small>{t("Solo lo ve tu equipo. Sirve para encontrar la conversación.")}</small>
              </label>
              <label className="field">
                <span>{t("Identificador del contacto (opcional)")}</span>
                <input value={externalId} maxLength={64} onChange={(e) => setExternalId(e.target.value)} />
                <small>
                  {t(
                    "El número con el que tu organización lo reconoce: código de cliente, número de afiliado… Solo lo ve tu equipo, y luego puedes buscarlo con él.",
                  )}
                </small>
              </label>
            </>
          )}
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
      )}
    </div>
  );
}
