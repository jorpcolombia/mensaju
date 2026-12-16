"use client";

import { useAuth } from "@clerk/nextjs";
import type {
  BroadcastListResponse,
  Conversation,
  GetBroadcastListResponse,
  SendBroadcastResponse,
} from "@messages/shared-types";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "../../../../components/I18n";
import { BackIcon } from "../../../../components/Icons";
import { MemberPicker } from "../../../../components/MemberPicker";
import { useInbox } from "../../../../components/StaffInbox";
import { apiFetch } from "../../../../lib/api";
import { friendlyError } from "../../../../lib/errors";
import { customerLabel } from "../../../../lib/labels";

/** One broadcast list: write to everyone in it, and change who is in it. */
export default function BroadcastListPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const router = useRouter();
  const { refresh } = useInbox();
  const [data, setData] = useState<GetBroadcastListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SendBroadcastResponse | null>(null);
  // Kept while the same text is being retried, so nobody gets it twice.
  const clientId = useRef<string | null>(null);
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

  async function send() {
    setSending(true);
    setError(null);
    setResult(null);
    clientId.current ??= crypto.randomUUID();
    try {
      const sent = await apiFetch<SendBroadcastResponse>(
        `/broadcast-lists/${id}/messages`,
        await getToken(),
        {
          method: "POST",
          body: JSON.stringify({ text, clientId: clientId.current }),
        },
      );
      setResult(sent);
      if (!sent.failed.length) {
        setText("");
        clientId.current = null;
      }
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
            <form
              className="tarjeta"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <label className="field">
                <span>{t("Mensaje para todos")}</span>
                <textarea
                  value={text}
                  maxLength={4096}
                  onChange={(e) => {
                    setText(e.target.value);
                    // Another text is another message.
                    clientId.current = null;
                  }}
                />
                <small>
                  {t(
                    "Cada persona lo recibe en su propio chat y cuenta como un mensaje de tu plan.",
                  )}
                </small>
              </label>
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
              <button
                className="btn primary"
                disabled={sending || !text.trim() || data.members.length === 0}
              >
                {sending ? t("Enviando…") : t("Enviar a la lista")}
              </button>
            </form>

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
