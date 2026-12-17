"use client";

import {
  DISAPPEAR_AFTER_MS,
  type GetConversationResponse,
  type Message,
  type OpenViewOnceResponse,
  type SetDisappearingRequest,
} from "@messages/shared-types";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import type { T, Text } from "../lib/i18n";
import { CloseIcon, TimerIcon } from "./Icons";
import { useT } from "./I18n";

const DURATIONS: Record<number, Text> = {
  [DISAPPEAR_AFTER_MS[0]]: "24 horas",
  [DISAPPEAR_AFTER_MS[1]]: "7 días",
  [DISAPPEAR_AFTER_MS[2]]: "90 días",
};
export const disappearLabel = (t: T, afterMs: number) => t(DURATIONS[afterMs] ?? "7 días");

/** The line above the composer while disappearing messages are on; it opens the setting. */
export function DisappearingBar({ afterMs, onOpen }: { afterMs?: number; onOpen: () => void }) {
  const t = useT();
  if (!afterMs) return null;
  return (
    <button type="button" className="temporales" onClick={onOpen}>
      <TimerIcon /> {t("Mensajes temporales: desaparecen {0} después de enviarse.", disappearLabel(t, afterMs))}
    </button>
  );
}

/** Turns disappearing messages on or off for the conversation. Either side may. */
export function DisappearingDialog({
  conversationId,
  afterMs,
  getToken,
  onSaved,
  onClose,
}: {
  conversationId: string;
  afterMs?: number;
  getToken: () => Promise<string | null>;
  onSaved: (afterMs: number | undefined) => void;
  onClose: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<number | null>(afterMs ?? null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    ref.current!.showModal();
  }, []);
  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="temporales-titulo" onClose={onClose}>
      <header>
        <h2 id="temporales-titulo">{t("Mensajes temporales")}</h2>
        <button type="button" className="redondo" aria-label={t("Cerrar")} onClick={() => ref.current!.close()}>
          <CloseIcon />
        </button>
      </header>
      <form
        id="temporales-form"
        className="dialogo-cuerpo"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          try {
            const body: SetDisappearingRequest = { afterMs: choice };
            const { conversation } = await apiFetch<GetConversationResponse>(
              `/conversations/${conversationId}/disappearing`,
              await getToken(),
              { method: "PUT", body: JSON.stringify(body) },
            );
            onSaved(conversation.disappearAfterMs);
            ref.current!.close();
          } catch (err) {
            setError(friendlyError(t, err, t("No pudimos guardar el cambio. Inténtalo de nuevo.")));
          }
        }}
      >
        <p className="muted">
          {t(
            "Los mensajes nuevos de los dos lados desaparecen pasado ese tiempo, con sus archivos. Los que ya se enviaron no cambian. La otra persona puede guardarlos antes, con una captura o reenviándolos.",
          )}
        </p>
        {[...DISAPPEAR_AFTER_MS, null].map((value) => (
          <label key={value ?? "off"} className="opcion">
            <input type="radio" name="temporales" checked={choice === value} onChange={() => setChoice(value)} />
            <span>{value ? disappearLabel(t, value) : t("Desactivados")}</span>
          </label>
        ))}
        {error && <p className="error-texto">{error}</p>}
      </form>
      <footer>
        <button type="button" className="btn" onClick={() => ref.current!.close()}>
          {t("Cancelar")}
        </button>
        <button form="temporales-form" className="btn primary">
          {t("Guardar")}
        </button>
      </footer>
    </dialog>
  );
}

/** Loads whether the conversation has disappearing messages on, and keeps it current. */
export function useDisappearing(conversationId: string, getToken: () => Promise<string | null>) {
  const [afterMs, setAfterMs] = useState<number | undefined>();
  useEffect(() => {
    let live = true;
    setAfterMs(undefined);
    void (async () => {
      const { conversation } = await apiFetch<GetConversationResponse>(`/conversations/${conversationId}`, await getToken());
      if (live) setAfterMs(conversation.disappearAfterMs);
    })().catch(() => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);
  return [afterMs, setAfterMs] as const;
}

/** A view-once photo or video: its recipient opens it once, full screen; its sender only sees if it was. */
export function ViewOnceCard({
  message,
  mine,
  getToken,
}: {
  message: Message;
  mine: boolean;
  getToken: () => Promise<string | null>;
}) {
  const t = useT();
  const [open, setOpen] = useState<OpenViewOnceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const once = message.viewOnce!;
  const label = once.type === "video" ? t("Video") : t("Foto");
  const opened = Boolean(once.viewedAt);
  return (
    <>
      <button
        type="button"
        className={opened ? "ver-una-vez abierta" : "ver-una-vez"}
        disabled={mine || opened}
        onClick={async () => {
          setError(null);
          try {
            setOpen(await apiFetch<OpenViewOnceResponse>(`/messages/${message.id}/open`, await getToken(), { method: "POST" }));
          } catch (err) {
            setError(friendlyError(t, err, t("No pudimos abrirla. Inténtalo de nuevo.")));
          }
        }}
      >
        <span className="uno" aria-hidden>
          1
        </span>
        {opened ? t("Abierta") : mine ? t("{0} para ver una vez", label) : t("Ver {0} una vez", label.toLowerCase())}
      </button>
      {error && <small className="error-texto">{error}</small>}
      {open && <ViewOnceViewer file={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function ViewOnceViewer({ file, onClose }: { file: OpenViewOnceResponse; onClose: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current!.showModal();
  }, []);
  return (
    <dialog ref={ref} className="visor-una-vez" aria-label={t("Ver una vez")} onClose={onClose}>
      <button type="button" className="redondo" aria-label={t("Cerrar")} onClick={() => ref.current!.close()}>
        <CloseIcon />
      </button>
      {file.type === "video" ? (
        <video src={file.url} controls autoPlay playsInline controlsList="nodownload" />
      ) : (
        <img src={file.url} alt="" onContextMenu={(e) => e.preventDefault()} />
      )}
      <p>{t("Al cerrarla no podrás volver a verla.")}</p>
    </dialog>
  );
}
