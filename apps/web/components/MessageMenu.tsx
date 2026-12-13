"use client";

import type { Message } from "@messages/shared-types";
import { useState } from "react";
import { EmojiPicker } from "./EmojiPicker";
import { PlusIcon, ReplyIcon, StarIcon } from "./Icons";
import { Popover } from "./Popover";

const QUICK = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

/** What can be done with a message: react, answer and, for a sticker, keep it. */
export function MessageMenu({
  message,
  anchor,
  mine,
  reaction,
  favorite,
  onReact,
  onReply,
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
  onFavorite: (favorite: boolean) => void;
  onClose: () => void;
}) {
  const [picking, setPicking] = useState(false);

  function act(action: () => void) {
    onClose();
    action();
  }
  const quick = reaction && !QUICK.includes(reaction) ? [reaction, ...QUICK.slice(0, 5)] : QUICK;

  return (
    <Popover anchor={anchor} align={mine ? "right" : "left"} label="Opciones del mensaje" onClose={onClose}>
      {picking ? (
        <EmojiPicker onPick={(emoji) => act(() => onReact(emoji))} />
      ) : (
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
            <button type="button" aria-label="Más emojis" onClick={() => setPicking(true)}>
              <PlusIcon />
            </button>
          </div>
          <div className="acciones-mensaje">
            <button type="button" onClick={() => act(onReply)}>
              <ReplyIcon /> Responder
            </button>
            {message.sticker && (
              <button type="button" disabled={favorite === undefined} onClick={() => act(() => onFavorite(!favorite))}>
                <StarIcon /> {favorite ? "Quitar de favoritos" : "Agregar a favoritos"}
              </button>
            )}
          </div>
        </>
      )}
    </Popover>
  );
}
