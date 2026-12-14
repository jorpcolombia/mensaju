"use client";

import type { Message } from "@messages/shared-types";
import { useState } from "react";
import { EmojiPicker } from "./EmojiPicker";
import { CopyIcon, EditIcon, ForwardIcon, PlusIcon, ReplyIcon, StarIcon, TrashIcon } from "./Icons";
import { Popover } from "./Popover";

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
  onClose: () => void;
}) {
  const [step, setStep] = useState<"options" | "emojis" | "delete">("options");

  function act(action: () => void) {
    onClose();
    action();
  }
  const quick = reaction && !QUICK.includes(reaction) ? [reaction, ...QUICK.slice(0, 5)] : QUICK;

  return (
    <Popover anchor={anchor} align={mine ? "right" : "left"} label="Opciones del mensaje" onClose={onClose}>
      {step === "emojis" && <EmojiPicker onPick={(emoji) => act(() => onReact(emoji))} />}
      {step === "delete" && (
        <div className="confirmar">
          <p>¿Eliminar este mensaje para todos?</p>
          <button type="button" className="btn small" autoFocus onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn small danger" onClick={() => act(onDelete!)}>
            Eliminar para todos
          </button>
        </div>
      )}
      {step === "options" && (
        <>
          <div className="reaccionar" role="group" aria-label="Reaccionar">
            {quick.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-pressed={emoji === reaction}
                aria-label={emoji === reaction ? `Quitar reacción ${emoji}` : `Reaccionar con ${emoji}`}
                onClick={() => act(() => onReact(emoji === reaction ? null : emoji))}
              >
                {emoji}
              </button>
            ))}
            <button type="button" aria-label="Más emojis" onClick={() => setStep("emojis")}>
              <PlusIcon />
            </button>
          </div>
          <div className="acciones-mensaje">
            <button type="button" onClick={() => act(onReply)}>
              <ReplyIcon /> Responder
            </button>
            {message.text && (
              <button type="button" onClick={() => act(() => void navigator.clipboard?.writeText(message.text!))}>
                <CopyIcon /> Copiar
              </button>
            )}
            <button type="button" onClick={() => act(onForward)}>
              <ForwardIcon /> Reenviar
            </button>
            {message.sticker && (
              <button type="button" disabled={favorite === undefined} onClick={() => act(() => onFavorite(!favorite))}>
                <StarIcon /> {favorite ? "Quitar de favoritos" : "Agregar a favoritos"}
              </button>
            )}
            {onEdit && (
              <button type="button" onClick={() => act(onEdit)}>
                <EditIcon /> Editar
              </button>
            )}
            {onDelete && (
              <button type="button" onClick={() => setStep("delete")}>
                <TrashIcon /> Eliminar
              </button>
            )}
          </div>
        </>
      )}
    </Popover>
  );
}
