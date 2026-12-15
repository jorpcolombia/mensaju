"use client";

import { MAX_REQUEST_MESSAGES, type Conversation, type GetConversationResponse } from "@messages/shared-types";
import { useState } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { BlockIcon, FlagIcon, MoreIcon } from "./Icons";
import { Popover } from "./Popover";
import { ReportDialog } from "./ReportDialog";
import { useT } from "./I18n";

type Props = {
  conversation: Conversation;
  getToken: () => Promise<string | null>;
  onChange: (conversation: Conversation) => void;
};

/** Accepting, blocking and unblocking, shared by the banner and the header menu. */
function useConversationAction({ conversation, getToken, onChange }: Props) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function act(path: "accept" | "block", method: "POST" | "DELETE"): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const { conversation: changed } = await apiFetch<GetConversationResponse>(
        `/conversations/${conversation.id}/${path}`,
        await getToken(),
        { method },
      );
      onChange(changed);
      return true;
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos guardar el cambio. Inténtalo de nuevo.")));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { act, busy, error };
}

/** In the header of a customer's thread: block, unblock or report the account at any time. */
export function AccountMenu(props: Props) {
  const t = useT();
  const { conversation, getToken, onChange } = props;
  const { act, busy, error } = useConversationAction(props);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const [reporting, setReporting] = useState(false);
  const name = conversation.accountName ?? t("Esta cuenta");
  return (
    <>
      <button
        type="button"
        className="redondo"
        aria-label={t("Más opciones")}
        aria-expanded={Boolean(menu)}
        onClick={(e) => setMenu(menu ? null : e.currentTarget)}
      >
        <MoreIcon />
      </button>
      {menu && (
        <Popover anchor={menu} align="right" label={t("Más opciones")} onClose={() => setMenu(null)}>
          <div className="acciones-mensaje">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                if (await act("block", conversation.blocked ? "DELETE" : "POST")) setMenu(null);
              }}
            >
              <BlockIcon />
              {conversation.blocked ? t("Desbloquear a {0}", name) : t("Bloquear a {0}", name)}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setMenu(null);
                setReporting(true);
              }}
            >
              <FlagIcon />
              {t("Reportar a {0}", name)}
            </button>
          </div>
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
        </Popover>
      )}
      {reporting && (
        <ReportDialog
          conversationId={conversation.id}
          accountName={name}
          getToken={getToken}
          onDone={({ conversation: changed }) => onChange(changed)}
          onClose={() => setReporting(false)}
        />
      )}
    </>
  );
}

/**
 * Above the composer of someone an account wrote to first: accept, block or report it. Writing back
 * accepts too. Once blocked, the way back.
 */
export function RequestBanner(props: Props) {
  const t = useT();
  const { conversation, getToken, onChange } = props;
  const { act, busy, error } = useConversationAction(props);
  const [reporting, setReporting] = useState(false);
  const name = conversation.accountName ?? t("Esta cuenta");

  if (!conversation.requestPending && !conversation.blocked) return null;

  return (
    <div className="solicitud" role="region" aria-label={conversation.blocked ? t("Cuenta bloqueada") : t("Solicitud de mensaje")}>
      {conversation.blocked ? (
        <p>{t("Bloqueaste a {0}. No puede escribirte y tú no puedes escribirle.", name)}</p>
      ) : (
        <p>
          {t(
            "{0} te escribió por primera vez. Si respondes o aceptas, podrá seguir escribiéndote; mientras tanto no sabe si leíste sus mensajes.",
            name,
          )}
        </p>
      )}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <div className="acciones">
        {conversation.blocked ? (
          <button type="button" className="btn small" disabled={busy} onClick={() => void act("block", "DELETE")}>
            {t("Desbloquear")}
          </button>
        ) : (
          <>
            <button type="button" className="btn small primary" disabled={busy} onClick={() => void act("accept", "POST")}>
              {t("Aceptar")}
            </button>
            <button type="button" className="btn small" disabled={busy} onClick={() => void act("block", "POST")}>
              {t("Bloquear")}
            </button>
          </>
        )}
        <button type="button" className="btn small danger" disabled={busy} onClick={() => setReporting(true)}>
          {t("Reportar")}
        </button>
      </div>
      {reporting && (
        <ReportDialog
          conversationId={conversation.id}
          accountName={name}
          getToken={getToken}
          onDone={({ conversation: changed }) => onChange(changed)}
          onClose={() => setReporting(false)}
        />
      )}
    </div>
  );
}

/** Above the composer of the team: why it may not write, or how much more it may. */
export function TeamRequestNotice({ conversation }: { conversation: Conversation }) {
  const t = useT();
  if (conversation.blocked) {
    return (
      <div className="solicitud" role="status">
        <p>{t("Esta persona bloqueó la cuenta. No puedes escribirle mientras no te desbloquee.")}</p>
      </div>
    );
  }
  if (!conversation.requestPending) return null;
  return (
    <div className="solicitud" role="status">
      <p>
        {t(
          "Esta persona aún no acepta tus mensajes. Hasta que responda o acepte, puedes enviarle {0} en total y no verás si los leyó.",
          MAX_REQUEST_MESSAGES,
        )}
      </p>
    </div>
  );
}
