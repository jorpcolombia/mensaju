"use client";

import type { Message } from "@messages/shared-types";
import { useState } from "react";
import { EmojiPicker } from "./EmojiPicker";
import { ChatIcon, CopyIcon, EditIcon, ForwardIcon, PlusIcon, ReplyIcon, StarIcon, TrashIcon } from "./Icons";
import { Popover } from "./Popover";
import { useT } from "./I18n";

const QUICK = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

/** What can be done with a message. `onEdit` and `onDelete` are missing when it is too late for them. */
export function MessageMenu({
  message,
  anchor,
  mine,
  reaction,
  favorite,
  onReact,
  onReply,
  onForward,
  onEdit,
  onDelete,
  onFavorite,
  starred,
  onStar,
  onMarkUnread,
  onClose,
}: {
  message: Message;
  anchor: HTMLElement;
  mine: boolean;
  /** The reader's own reaction. */
  reaction?: string;
  /** Whether the sticker is a favorite; undefined until it is known. */
  favorite?: boolean;
  onReact: (emoji: string | null) => void;
  onReply: () => void;
  onForward: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onFavorite: (favorite: boolean) => void;
  /** Whether the reader starred the message. */
  starred: boolean;
  onStar: (starred: boolean) => void;
  /** Leaves the conversation unread from this message on; only for what the other party wrote. */
  onMarkUnread?: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const [step, setStep] = useState<"options" | "emojis" | "delete">("options");

  function act(action: () => void) {
    onClose();
    action();
  }
  const quick = reaction && !QUICK.includes(reaction) ? [reaction, ...QUICK.slice(0, 5)] : QUICK;

  return (
    <Popover anchor={anchor} align={mine ? "right" : "left"} label={t("Opciones del mensaje")} onClose={onClose}>
      {step === "emojis" && <EmojiPicker onPick={(emoji) => act(() => onReact(emoji))} />}
      {step === "delete" && (
        <div className="confirmar">
          <p>{t("¿Eliminar este mensaje para todos?")}</p>
          <button type="button" className="btn small" autoFocus onClick={onClose}>
            {t("Cancelar")}
          </button>
          <button type="button" className="btn small danger" onClick={() => act(onDelete!)}>
            {t("Eliminar para todos")}
          </button>
        </div>
      )}
      {step === "options" && (
        <>
          <div className="reaccionar" role="group" aria-label={t("Reaccionar")}>
            {quick.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-pressed={emoji === reaction}
                aria-label={emoji === reaction ? t("Quitar reacción {0}", emoji) : t("Reaccionar con {0}", emoji)}
                onClick={() => act(() => onReact(emoji === reaction ? null : emoji))}
              >
                {emoji}
              </button>
            ))}
            <button type="button" aria-label={t("Más emojis")} onClick={() => setStep("emojis")}>
              <PlusIcon />
            </button>
          </div>
          <div className="acciones-mensaje">
            <button type="button" onClick={() => act(onReply)}>
              <ReplyIcon /> {t("Responder")}
            </button>
            {message.text && (
              <button type="button" onClick={() => act(() => void navigator.clipboard?.writeText(message.text!))}>
                <CopyIcon /> {t("Copiar")}
              </button>
            )}
            {!message.poll && (
              <button type="button" onClick={() => act(onForward)}>
                <ForwardIcon /> {t("Reenviar")}
              </button>
            )}
            <button type="button" onClick={() => act(() => onStar(!starred))}>
              <StarIcon /> {starred ? t("Quitar destacado") : t("Destacar")}
            </button>
            {onMarkUnread && (
              <button type="button" onClick={() => act(onMarkUnread)}>
                <ChatIcon /> {t("Marcar como no leído desde aquí")}
              </button>
            )}
            {message.sticker && !message.sticker.provider && (
              <button type="button" disabled={favorite === undefined} onClick={() => act(() => onFavorite(!favorite))}>
                <StarIcon /> {favorite ? t("Quitar de favoritos") : t("Agregar a favoritos")}
              </button>
            )}
            {onEdit && (
              <button type="button" onClick={() => act(onEdit)}>
                <EditIcon /> {t("Editar")}
              </button>
            )}
            {onDelete && (
              <button type="button" onClick={() => setStep("delete")}>
                <TrashIcon /> {t("Eliminar")}
              </button>
            )}
          </div>
        </>
      )}
    </Popover>
  );
}
