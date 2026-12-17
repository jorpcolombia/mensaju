"use client";

import { useAuth } from "@clerk/nextjs";
import {
  messagePreview,
  type Attachment,
  type BroadcastListResponse,
  type Conversation,
  type GetBroadcastListResponse,
  type SendBroadcastRequest,
  type SendBroadcastResponse,
  type Sticker,
} from "@messages/shared-types";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Composer, type ComposerHandle, type Panel } from "../../../../components/Composer";
import { useT } from "../../../../components/I18n";
import { BackIcon } from "../../../../components/Icons";
import { MemberPicker } from "../../../../components/MemberPicker";
import { useInbox } from "../../../../components/StaffInbox";
import { apiFetch } from "../../../../lib/api";
import { friendlyError } from "../../../../lib/errors";
import { customerLabel } from "../../../../lib/labels";
import { stickerAsKlipy } from "../../../../lib/klipy";
import { useStickers } from "../../../../lib/stickers";
import { attachmentTypeFor, uploadAttachment, type VoiceInfo } from "../../../../lib/upload";

/** What is being sent to the list, kept until everyone has it so a retry writes to no one twice. */
interface Outgoing {
  clientId: string;
  text?: string;
  files: File[];
  voice?: VoiceInfo;
  sticker?: Sticker;
  /** The files already uploaded, in the same order. */
  uploaded: Attachment[];
}

/** One broadcast list: write to everyone in it, and change who is in it. */
export default function BroadcastListPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const router = useRouter();
  const { refresh } = useInbox();
  const [data, setData] = useState<GetBroadcastListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SendBroadcastResponse | null>(null);
  const [outgoing, setOutgoing] = useState<Outgoing | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const composerRef = useRef<ComposerHandle>(null);
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const token = useCallback(() => tokenRef.current(), []);
  // The stickers one can send are the account's: any member's conversation tells which.
  const stickers = useStickers(data?.members[0]?.id ?? "", token, panel === "stickers");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [members, setMembers] = useState<Conversation[]>([]);
  const [saving, setSaving] = useState(false);

  async function load() {
    const loaded = await apiFetch<GetBroadcastListResponse>(
      `/broadcast-lists/${id}`,
      await getToken(),
    );
    setData(loaded);
    setName(loaded.list.name);
    setMembers(loaded.members);
  }
  useEffect(() => {
    load().catch((err) => setError(friendlyError(t, err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function send(message: Outgoing) {
    setPanel(null);
    setOutgoing(message);
    setSending(true);
    setError(null);
    setResult(null);
    try {
      const auth = await getToken();
      for (const [i, file] of message.files.entries()) {
        message.uploaded[i] ??= await uploadAttachment(file, { broadcastListId: id }, auth, {
          voice: message.voice,
          signal: new AbortController().signal,
          onProgress: () => {},
        });
      }
      const body: SendBroadcastRequest = {
        clientId: message.clientId,
        text: message.text,
        attachments: message.uploaded.length ? message.uploaded : undefined,
        stickerId: message.sticker && !message.sticker.provider ? message.sticker.id : undefined,
        klipy: message.sticker && stickerAsKlipy(message.sticker),
      };
      const sent = await apiFetch<SendBroadcastResponse>(`/broadcast-lists/${id}/messages`, auth, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setResult(sent);
      if (!sent.failed.length) setOutgoing(null);
      void refresh();
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos enviar el mensaje. Inténtalo de nuevo.")));
    }
    setSending(false);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await apiFetch<BroadcastListResponse>(`/broadcast-lists/${id}`, await getToken(), {
        method: "PATCH",
        body: JSON.stringify({ name: name.trim(), conversationIds: members.map((m) => m.id) }),
      });
      await load();
      setEditing(false);
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos guardar el cambio. Inténtalo de nuevo.")));
    }
    setSaving(false);
  }

  async function remove() {
    if (
      !window.confirm(
        t("¿Eliminar esta lista? Los mensajes ya enviados se quedan en cada conversación."),
      )
    )
      return;
    setError(null);
    try {
      await apiFetch(`/broadcast-lists/${id}`, await getToken(), { method: "DELETE" });
      router.push("/conversations/broadcasts");
    } catch (err) {
      setError(friendlyError(t, err));
    }
  }

  const list = data?.list;
  const failedFirst = result?.failed[0]?.error;

  return (
    <div className="difusion">
      <header className="hilo-cabeza">
        <Link
          className="volver"
          href="/conversations/broadcasts"
          aria-label={t("Volver a las listas")}
        >
          <BackIcon />
        </Link>
        <div>
          <h2>{list?.name ?? t("Lista de difusión")}</h2>
          {list && (
            <div className="muted">
              {list.accountName
                ? t("{0} personas · {1}", String(list.memberCount), list.accountName)
                : t("{0} personas", String(list.memberCount))}
            </div>
          )}
        </div>
      </header>
      <div className="difusion-cuerpo">
        <Link className="btn small" href="/conversations/broadcasts">
          {t("Todas las listas")}
        </Link>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {!data && !error && <p className="muted">{t("Cargando…")}</p>}
        {data && (
          <>
            <section className="tarjeta difusion-mensaje">
              <h3>{t("Mensaje para todos")}</h3>
              <small className="muted">
                {t("Cada persona lo recibe en su propio chat y cuenta como un mensaje de tu plan.")}
              </small>
              {outgoing && (
                <p className="difusion-pendiente">
                  {sending ? t("Enviando…") : t("Sin enviar:")}{" "}
                  <span>
                    {messagePreview({
                      text: outgoing.text,
                      sticker: outgoing.sticker && { label: outgoing.sticker.label },
                      attachments: outgoing.files.map((file) => ({
                        type: attachmentTypeFor(file) ?? "document",
                        fileName: file.name,
                        waveform: outgoing.voice?.waveform,
                      })),
                    }, t.language)}
                  </span>
                </p>
              )}
              {result && (
                <p className={result.failed.length ? "alert" : "ok"} role="status">
                  {result.failed.length
                    ? t(
                        "Llegó a {0} de {1} personas. {2}",
                        String(result.sent),
                        String(result.sent + result.failed.length),
                        friendlyError(
                          t,
                          failedFirst,
                          t("Puedes enviarlo otra vez: nadie lo recibirá dos veces."),
                        ),
                      )
                    : t("Enviado a {0} personas.", String(result.sent))}
                </p>
              )}
              {outgoing && !sending && (
                <div className="acciones">
                  <button className="btn primary" onClick={() => void send(outgoing)}>
                    {t("Enviar otra vez")}
                  </button>
                  <button
                    className="btn"
                    onClick={() => {
                      setOutgoing(null);
                      setResult(null);
                      setError(null);
                    }}
                  >
                    {t("Descartar")}
                  </button>
                </div>
              )}
              {data.members.length > 0 && !outgoing && (
                <div className="difusion-redactar">
                  <Composer
                    ref={composerRef}
                    conversationId={`broadcast:${id}`}
                    typing={false}
                    getToken={token}
                    stickers={stickers}
                    panel={panel}
                    onPanel={setPanel}
                    editing={null}
                    onCancelContext={() => {}}
                    onEdit={() => {}}
                    onProblem={setError}
                    onSend={({ text, files = [], voice, sticker }) =>
                      void send({ clientId: crypto.randomUUID(), text, files, voice, sticker, uploaded: [] })
                    }
                  />
                </div>
              )}
            </section>

            <section className="tarjeta">
              <div className="acciones">
                <h3>{t("Personas")}</h3>
                {!editing && (
                  <button className="btn small" onClick={() => setEditing(true)}>
                    {t("Editar lista")}
                  </button>
                )}
              </div>
              {editing ? (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void save();
                  }}
                >
                  <label className="field">
                    <span>{t("Nombre de la lista")}</span>
                    <input
                      value={name}
                      maxLength={80}
                      required
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  <MemberPicker
                    accountId={data.list.accountId}
                    selected={members}
                    max={data.maxMembers}
                    onChange={setMembers}
                  />
                  <div className="acciones">
                    <button className="btn primary" disabled={saving || !name.trim()}>
                      {saving ? t("Guardando…") : t("Guardar")}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setEditing(false);
                        setName(data.list.name);
                        setMembers(data.members);
                      }}
                    >
                      {t("Cancelar")}
                    </button>
                    <button type="button" className="btn danger" onClick={() => void remove()}>
                      {t("Eliminar lista")}
                    </button>
                  </div>
                </form>
              ) : data.members.length === 0 ? (
                <p className="muted">{t("La lista está vacía. Edítala para agregar personas.")}</p>
              ) : (
                <MembersList members={data.members} />
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function MembersList({ members }: { members: Conversation[] }) {
  const t = useT();
  return (
    <ul className="listas">
      {members.map((c) => (
        <li key={c.id}>
          <Link className="fila" href={`/conversations/${c.id}`}>
            <span className="fila-texto">{customerLabel(t, c).title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
