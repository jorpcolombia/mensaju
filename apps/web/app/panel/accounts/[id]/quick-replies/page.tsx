"use client";

import {
  MAX_QUICK_REPLIES,
  type ListQuickRepliesResponse,
  type QuickReply,
  type QuickReplyResponse,
} from "@messages/shared-types";
import { useEffect, useState } from "react";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { useT } from "../../../../../components/I18n";

/** Lowercase, no spaces: what follows "/" in the composer. */
const toShortcut = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 30);

function ReplyForm({
  initial,
  submit,
  onCancel,
}: {
  initial?: QuickReply;
  submit: (value: { shortcut: string; text: string }) => Promise<void>;
  onCancel?: () => void;
}) {
  const t = useT();
  const [shortcut, setShortcut] = useState(initial?.shortcut ?? "");
  const [text, setText] = useState(initial?.text ?? "");
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void submit({ shortcut, text: text.trim() }).then(() => {
          if (!initial) {
            setShortcut("");
            setText("");
          }
        });
      }}
    >
      <label className="field">
        <span>{t("Atajo")}</span>
        <div className="atajo-campo">
          <span aria-hidden>/</span>
          <input value={shortcut} maxLength={30} onChange={(e) => setShortcut(toShortcut(e.target.value))} />
        </div>
      </label>
      <label className="field">
        <span>{t("Mensaje")}</span>
        <textarea rows={3} value={text} maxLength={4096} onChange={(e) => setText(e.target.value)} />
        <small>
          {t("{0} se cambia por el nombre que le diste al cliente y {1}, por el de esta cuenta.", "{nombre}", "{cuenta}")}
        </small>
      </label>
      <div className="row">
        <button className="btn primary" disabled={!shortcut || !text.trim()}>
          {initial ? t("Guardar") : t("Agregar respuesta")}
        </button>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            {t("Cancelar")}
          </button>
        )}
      </div>
    </form>
  );
}

export default function AccountQuickRepliesPage() {
  const t = useT();
  const { account, call, run, fail } = useAccountSettings();
  const [replies, setReplies] = useState<QuickReply[]>([]);
  const [editing, setEditing] = useState<string | null>(null);

  async function load() {
    const { quickReplies } = await call<ListQuickRepliesResponse>(`/quick-replies?accountId=${account.id}`);
    setReplies(quickReplies);
  }
  useEffect(() => {
    load().catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section>
      <h2>{t("Respuestas rápidas")}</h2>
      <p className="muted">
        {t(
          "Textos que el equipo escribe seguido. En una conversación, escribe / y el atajo para usarlos. Se pueden revisar antes de enviar.",
        )}
      </p>

      {replies.length === 0 && <p className="muted">{t("Todavía no hay respuestas rápidas.")}</p>}
      <ul className="respuestas-rapidas">
        {replies.map((reply) =>
          editing === reply.id ? (
            <li key={reply.id}>
              <ReplyForm
                initial={reply}
                onCancel={() => setEditing(null)}
                submit={(value) =>
                  run(async () => {
                    await call<QuickReplyResponse>(`/quick-replies/${reply.id}`, "PATCH", value);
                    setEditing(null);
                    await load();
                  }, t("Respuesta guardada."))
                }
              />
            </li>
          ) : (
            <li key={reply.id}>
              <div>
                <code>/{reply.shortcut}</code>
                <p>{reply.text}</p>
              </div>
              <div className="row">
                <button className="btn small" onClick={() => setEditing(reply.id)}>
                  {t("Editar")}
                </button>
                <button
                  className="btn small danger"
                  onClick={() => {
                    if (!window.confirm(t("¿Eliminar la respuesta /{0}?", reply.shortcut))) return;
                    void run(async () => {
                      await call(`/quick-replies/${reply.id}`, "DELETE");
                      await load();
                    }, t("Respuesta eliminada."));
                  }}
                >
                  {t("Eliminar")}
                </button>
              </div>
            </li>
          ),
        )}
      </ul>

      {replies.length < MAX_QUICK_REPLIES && (
        <>
          <h3>{t("Nueva respuesta")}</h3>
          <ReplyForm
            submit={(value) =>
              run(async () => {
                await call<QuickReplyResponse>("/quick-replies", "POST", { accountId: account.id, ...value });
                await load();
              }, t("Respuesta agregada."))
            }
          />
        </>
      )}
    </section>
  );
}
