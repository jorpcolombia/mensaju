"use client";

import {
  MAX_FORWARD_TARGETS,
  messagePreview,
  type Conversation,
  type ForwardMessageRequest,
  type ForwardMessageResponse,
  type ListConversationsResponse,
  type Message,
} from "@messages/shared-types";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { customerLabel } from "../lib/labels";
import { Avatar } from "./Avatar";
import { CloseIcon, SearchIcon, SendIcon } from "./Icons";
import { useT } from "./I18n";

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Chooses which conversations a message is forwarded to. */
export function ForwardDialog({
  message,
  viewer,
  sendableAccounts,
  getToken,
  onSent,
  onClose,
}: {
  message: Message;
  viewer: Message["senderType"];
  /** For staff, the accounts they may write from. */
  sendableAccounts?: string[];
  getToken: () => Promise<string | null>;
  onSent: (messages: Message[]) => void;
  onClose: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Sent with the forward so that a retry after a lost response returns the copies already made instead
  // of making them again. A new choice of conversations is a new forward.
  const clientId = useRef<string | null>(null);
  useEffect(() => {
    clientId.current = null;
  }, [chosen]);

  useEffect(() => {
    ref.current!.showModal();
    void (async () => {
      try {
        const page = await apiFetch<ListConversationsResponse>("/conversations?limit=100", await getToken());
        setConversations(page.conversations);
      } catch (err) {
        setError(friendlyError(t, err, t("No pudimos cargar tus conversaciones. Inténtalo de nuevo.")));
      }
    })();
  }, [t, getToken]);

  async function forward() {
    setBusy(true);
    setError(null);
    try {
      clientId.current ??= crypto.randomUUID();
      // `clientId` is optional for the API (older servers ignore it).
      const body: ForwardMessageRequest & { clientId: string } = { conversationIds: chosen, clientId: clientId.current };
      const { messages } = await apiFetch<ForwardMessageResponse>(`/messages/${message.id}/forward`, await getToken(), {
        method: "POST",
        body: JSON.stringify(body),
      });
      onSent(messages);
      ref.current!.close();
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos reenviar el mensaje. Inténtalo de nuevo.")));
      setBusy(false);
    }
  }

  const options = (conversations ?? [])
    .filter((c) => !sendableAccounts || sendableAccounts.includes(c.accountId))
    .map((c) => {
      if (viewer === "agent") return { id: c.id, ...customerLabel(t, c), via: c.accountName, url: undefined };
      const title = c.accountName ?? t("Organización");
      return { id: c.id, title, avatarName: title, via: undefined, url: c.accountAvatarUrl };
    })
    .filter((o) => plain(`${o.title} ${o.via ?? ""}`).includes(plain(search.trim())));

  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="reenviar-titulo" onClose={onClose}>
      <header>
        <h2 id="reenviar-titulo">{t("Reenviar a…")}</h2>
        <button type="button" className="redondo" aria-label={t("Cerrar")} onClick={() => ref.current!.close()}>
          <CloseIcon />
        </button>
      </header>
      <p className="cita">
        <span className="recorta">{messagePreview(message, t.language)}</span>
      </p>
      <label className="buscador">
        <span className="visually-hidden">{t("Buscar a quién reenviar")}</span>
        <SearchIcon />
        <input type="search" value={search} placeholder={t("Nombre")} onChange={(e) => setSearch(e.target.value)} />
      </label>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <ul>
        {!conversations && !error && <li className="muted">{t("Cargando…")}</li>}
        {conversations && options.length === 0 && (
          <li className="muted">{t("No hay conversaciones con ese nombre.")}</li>
        )}
        {options.map((o) => (
          <li key={o.id}>
            <label className="fila">
              <input
                type="checkbox"
                checked={chosen.includes(o.id)}
                disabled={!chosen.includes(o.id) && chosen.length >= MAX_FORWARD_TARGETS}
                onChange={(e) =>
                  setChosen((list) => (e.target.checked ? [...list, o.id] : list.filter((id) => id !== o.id)))
                }
              />
              <Avatar name={o.avatarName} url={o.url} />
              <span className="fila-texto">
                <strong className="recorta">{o.title}</strong>
                {o.via && <span className="muted">{o.via}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <footer>
        <span className="muted">{t("Hasta {0} conversaciones", MAX_FORWARD_TARGETS)}</span>
        <button type="button" className="btn primary" disabled={!chosen.length || busy} onClick={() => void forward()}>
          <SendIcon /> {busy ? t("Reenviando…") : chosen.length ? t("Reenviar a {0}", chosen.length) : t("Reenviar")}
        </button>
      </footer>
    </dialog>
  );
}
