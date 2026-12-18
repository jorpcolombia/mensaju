"use client";

import type {
  ConversationNote,
  CreateNoteRequest,
  ListNotesResponse,
  ListTeamResponse,
  NoteResponse,
  TeamMember,
} from "@messages/shared-types";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { useStableCallback } from "../lib/useLatest";
import { friendlyError } from "../lib/errors";
import { formatTime } from "../lib/labels";
import { useMe } from "../lib/me";
import { Avatar } from "./Avatar";
import { CloseIcon, EditIcon, TrashIcon } from "./Icons";
import { useT } from "./I18n";

/**
 * The team's internal notes in a conversation: loaded with the thread and kept current by the
 * team channel, which customers can't reach.
 */
export function useNotes(conversationId: string, getToken: () => Promise<string | null>, enabled: boolean) {
  const [notes, setNotes] = useState<ConversationNote[]>([]);
  const token = useStableCallback(getToken);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    setNotes([]);
    void (async () => {
      const page = await apiFetch<ListNotesResponse>(`/conversations/${conversationId}/notes`, await token());
      if (live) setNotes((known) => merge(known, page.notes));
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [conversationId, enabled, token]);
  return {
    notes,
    added: (note: ConversationNote) => setNotes((known) => merge(known, [note])),
    removed: (noteId: string) => setNotes((known) => known.filter((n) => n.id !== noteId)),
  };
}

function merge(known: ConversationNote[], incoming: ConversationNote[]) {
  const byId = new Map(known.map((n) => [n.id, n]));
  for (const n of incoming) byId.set(n.id, n);
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** One note among the messages: only the team sees it. */
export function NoteItem({
  note,
  getToken,
  onRemoved,
}: {
  note: ConversationNote;
  getToken: () => Promise<string | null>;
  onRemoved: () => void;
}) {
  const t = useT();
  const { me } = useMe();
  const [error, setError] = useState<string | null>(null);
  const mine = note.author.type === "user" && me?.user.id === note.author.id;
  return (
    <li className="nota-interna">
      <div className="nota-cabeza">
        <EditIcon />
        <strong>{t("Nota interna de {0}", note.author.name)}</strong>
        <time dateTime={note.createdAt}>{formatTime(t, note.createdAt)}</time>
        {mine && (
          <button
            type="button"
            className="redondo"
            aria-label={t("Borrar nota")}
            onClick={async () => {
              setError(null);
              try {
                await apiFetch(`/notes/${note.id}`, await getToken(), { method: "DELETE" });
                onRemoved();
              } catch (err) {
                setError(friendlyError(t, err, t("No pudimos borrarla. Inténtalo de nuevo.")));
              }
            }}
          >
            <TrashIcon />
          </button>
        )}
      </div>
      <p>{note.text}</p>
      {note.mentions.length > 0 && (
        <small className="muted">{t("Avisó a {0}", note.mentions.map((m) => m.name).join(", "))}</small>
      )}
      {error && <small className="error-texto">{error}</small>}
    </li>
  );
}

/** Writes a note for the team, choosing whom to notify. */
export function NoteDialog({
  conversationId,
  getToken,
  onAdded,
  onClose,
}: {
  conversationId: string;
  getToken: () => Promise<string | null>;
  onAdded: (note: ConversationNote) => void;
  onClose: () => void;
}) {
  const t = useT();
  const { me } = useMe();
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [mentions, setMentions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const token = useStableCallback(getToken);
  useEffect(() => {
    ref.current!.showModal();
  }, []);
  useEffect(() => {
    void (async () => {
      const { members } = await apiFetch<ListTeamResponse>(`/conversations/${conversationId}/team`, await token());
      setTeam(members);
    })().catch(() => {});
  }, [conversationId, token]);
  const others = team.filter((m) => m.id !== me?.user.id);
  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="nota-titulo" onClose={onClose}>
      <header>
        <h2 id="nota-titulo">{t("Nota interna")}</h2>
        <button type="button" className="redondo" aria-label={t("Cerrar")} onClick={() => ref.current!.close()}>
          <CloseIcon />
        </button>
      </header>
      <form
        id="nota-form"
        className="dialogo-cuerpo"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim()) return;
          setBusy(true);
          setError(null);
          try {
            const body: CreateNoteRequest = { text: text.trim(), mentions };
            const { note } = await apiFetch<NoteResponse>(`/conversations/${conversationId}/notes`, await getToken(), {
              method: "POST",
              body: JSON.stringify(body),
            });
            onAdded(note);
            ref.current!.close();
          } catch (err) {
            setError(friendlyError(t, err, t("No pudimos guardar la nota. Inténtalo de nuevo.")));
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="muted">{t("Solo la ve tu equipo; el cliente nunca.")}</p>
        <textarea
          className="input"
          rows={4}
          maxLength={4096}
          value={text}
          aria-label={t("Nota")}
          autoFocus
          onChange={(e) => setText(e.target.value)}
        />
        {others.length > 0 && (
          <fieldset className="nota-menciones">
            <legend>{t("Avisar a")}</legend>
            {others.map((m) => (
              <label key={m.id} className="opcion">
                <input
                  type="checkbox"
                  checked={mentions.includes(m.id)}
                  onChange={(e) =>
                    setMentions((list) => (e.target.checked ? [...list, m.id] : list.filter((id) => id !== m.id)))
                  }
                />
                <Avatar name={m.name} url={m.imageUrl} />
                <span>{m.name}</span>
              </label>
            ))}
          </fieldset>
        )}
        {error && <p className="error-texto">{error}</p>}
      </form>
      <footer>
        <button type="button" className="btn" onClick={() => ref.current!.close()}>
          {t("Cancelar")}
        </button>
        <button form="nota-form" className="btn primary" disabled={!text.trim() || busy}>
          {t("Guardar nota")}
        </button>
      </footer>
    </dialog>
  );
}
