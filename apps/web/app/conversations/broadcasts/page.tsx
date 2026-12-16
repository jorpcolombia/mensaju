"use client";

import { useAuth } from "@clerk/nextjs";
import type {
  BroadcastListResponse,
  Conversation,
  ListBroadcastListsResponse,
  BroadcastList,
} from "@messages/shared-types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "../../../components/I18n";
import { BackIcon, ChevronIcon } from "../../../components/Icons";
import { MemberPicker } from "../../../components/MemberPicker";
import { apiFetch } from "../../../lib/api";
import { friendlyError } from "../../../lib/errors";
import { useMe } from "../../../lib/me";
import { inScope, useScope } from "../../../lib/scope";

/** The broadcast lists of the accounts where the person may send, and a form to make one. */
export default function BroadcastListsPage() {
  const t = useT();
  const { getToken } = useAuth();
  const router = useRouter();
  const { me } = useMe();
  const scope = useScope(me);
  const sendable = (me?.accounts ?? []).filter(
    (a) => a.permissions.includes("messages:send") && inScope(scope, a),
  );
  const [lists, setLists] = useState<BroadcastList[] | null>(null);
  const [maxMembers, setMaxMembers] = useState<Record<string, number>>({});
  const [creating, setCreating] = useState(false);
  const [accountId, setAccountId] = useState("");
  const [name, setName] = useState("");
  const [members, setMembers] = useState<Conversation[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fromAccount = sendable.some((a) => a.id === accountId)
    ? accountId
    : (sendable[0]?.id ?? "");

  useEffect(() => {
    if (!me) return;
    getToken()
      .then((token) => apiFetch<ListBroadcastListsResponse>("/broadcast-lists", token))
      .then(({ lists, maxMembers }) => {
        setLists(lists);
        setMaxMembers(maxMembers);
      })
      .catch((err) => setError(friendlyError(t, err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me !== null]);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const { list } = await apiFetch<BroadcastListResponse>("/broadcast-lists", await getToken(), {
        method: "POST",
        body: JSON.stringify({
          accountId: fromAccount,
          name: name.trim(),
          conversationIds: members.map((m) => m.id),
        }),
      });
      router.push(`/conversations/broadcasts/${list.id}`);
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos crear la lista. Inténtalo de nuevo.")));
      setBusy(false);
    }
  }

  const shown = (lists ?? []).filter((l) => sendable.some((a) => a.id === l.accountId));
  const several = sendable.length > 1;

  return (
    <div className="difusion">
      <header className="hilo-cabeza">
        <Link className="volver" href="/conversations" aria-label={t("Volver a los mensajes")}>
          <BackIcon />
        </Link>
        <div>
          <h2>{t("Listas de difusión")}</h2>
          <div className="muted">
            {t("Un mismo mensaje para muchas personas, cada una en su propio chat.")}
          </div>
        </div>
      </header>
      <div className="difusion-cuerpo">
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {me && sendable.length === 0 ? (
          <p className="muted">{t("Necesitas permiso para enviar mensajes en alguna cuenta.")}</p>
        ) : (
          <>
            <section className="tarjeta">
              <p className="muted">
                {t(
                  "Quienes están en la lista no se ven entre sí: reciben el mensaje como cualquier otro y te responden en su conversación.",
                )}
              </p>
              {lists === null ? (
                <p className="muted">{t("Cargando…")}</p>
              ) : shown.length === 0 ? (
                <p className="muted">{t("Aún no tienes listas de difusión.")}</p>
              ) : (
                <ul className="listas">
                  {shown.map((l) => (
                    <li key={l.id}>
                      <Link className="fila" href={`/conversations/broadcasts/${l.id}`}>
                        <span className="fila-texto">
                          <strong>{l.name}</strong>
                          <span className="muted">
                            {several && l.accountName
                              ? t("{0} personas · {1}", String(l.memberCount), l.accountName)
                              : t("{0} personas", String(l.memberCount))}
                          </span>
                        </span>
                        <ChevronIcon />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {!creating && (
                <button className="btn primary" onClick={() => setCreating(true)} disabled={!me}>
                  {t("Nueva lista")}
                </button>
              )}
            </section>
            {creating && (
              <form
                className="tarjeta"
                onSubmit={(e) => {
                  e.preventDefault();
                  void create();
                }}
              >
                <h3>{t("Nueva lista")}</h3>
                {several && (
                  <label className="field">
                    <span>{t("Desde la cuenta")}</span>
                    <select
                      value={fromAccount}
                      onChange={(e) => {
                        setAccountId(e.target.value);
                        setMembers([]);
                      }}
                    >
                      {sendable.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="field">
                  <span>{t("Nombre de la lista")}</span>
                  <input
                    value={name}
                    maxLength={80}
                    required
                    onChange={(e) => setName(e.target.value)}
                  />
                  <small>{t("Solo lo ve tu equipo.")}</small>
                </label>
                <div className="field">
                  <span className="field-label">{t("Personas")}</span>
                  {fromAccount && (
                    <MemberPicker
                      accountId={fromAccount}
                      selected={members}
                      max={maxMembers[fromAccount] ?? 0}
                      onChange={setMembers}
                    />
                  )}
                </div>
                <div className="acciones">
                  <button className="btn primary" disabled={busy || !name.trim() || !fromAccount}>
                    {busy ? t("Guardando…") : t("Crear lista")}
                  </button>
                  <button type="button" className="btn" onClick={() => setCreating(false)}>
                    {t("Cancelar")}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
