"use client";

import type { MessageInteractive, MessagePoll, MessageSenderType } from "@messages/shared-types";
import { useState } from "react";
import { ListIcon } from "./Icons";
import { Popover } from "./Popover";
import { useT } from "./I18n";

/**
 * The buttons or list under a team's message. The customer taps one and it is sent as their answer;
 * the team sees them but can't press them.
 */
export function InteractiveOptions({
  interactive,
  onTap,
}: {
  interactive: MessageInteractive;
  /** Unset for whoever sent it. */
  onTap?: (optionId: string) => void;
}) {
  const t = useT();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  if (interactive.type === "buttons") {
    return (
      <div className="botones-mensaje">
        {interactive.options.map((option) => (
          <button key={option.id} type="button" disabled={!onTap} onClick={() => onTap?.(option.id)}>
            {option.title}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="botones-mensaje">
      <button type="button" aria-expanded={Boolean(anchor)} onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}>
        <ListIcon /> {interactive.button ?? t("Ver opciones")}
      </button>
      {anchor && (
        <Popover anchor={anchor} align="left" label={interactive.button ?? t("Opciones")} onClose={() => setAnchor(null)}>
          <ul className="lista-opciones">
            {interactive.options.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  disabled={!onTap}
                  onClick={() => {
                    setAnchor(null);
                    onTap?.(option.id);
                  }}
                >
                  <strong>{option.title}</strong>
                  {option.description && <span className="muted">{option.description}</span>}
                </button>
              </li>
            ))}
          </ul>
        </Popover>
      )}
    </div>
  );
}

/** A poll: each side's choices, and the reader's to change. */
export function PollCard({
  poll,
  viewer,
  peerName,
  onVote,
}: {
  poll: MessagePoll;
  viewer: MessageSenderType;
  peerName: string;
  onVote?: (optionIds: string[]) => void;
}) {
  const t = useT();
  const other: MessageSenderType = viewer === "agent" ? "customer" : "agent";
  const mine = poll.votes[viewer] ?? [];
  const theirs = poll.votes[other] ?? [];
  const voters = (mine.length ? 1 : 0) + (theirs.length ? 1 : 0);
  return (
    <fieldset className="encuesta">
      <legend>
        <strong>{poll.question}</strong>
        <small className="muted">{poll.multiple ? t("Elige una o más") : t("Elige una")}</small>
      </legend>
      {poll.options.map((option) => {
        const chosen = mine.includes(option.id);
        const count = (chosen ? 1 : 0) + (theirs.includes(option.id) ? 1 : 0);
        const who = [chosen && t("Tú"), theirs.includes(option.id) && peerName].filter(Boolean).join(", ");
        return (
          <label key={option.id} className="opcion-encuesta">
            <input
              type={poll.multiple ? "checkbox" : "radio"}
              name={`encuesta-${option.id}`}
              checked={chosen}
              disabled={!onVote}
              onChange={() =>
                onVote?.(
                  poll.multiple
                    ? chosen
                      ? mine.filter((id) => id !== option.id)
                      : [...mine, option.id]
                    : chosen
                      ? []
                      : [option.id],
                )
              }
              // A radio can't be unchecked by clicking it: this takes the vote back.
              onClick={(e) => {
                if (!poll.multiple && chosen) {
                  e.preventDefault();
                  onVote?.([]);
                }
              }}
            />
            <span className="texto-opcion">
              <span>{option.text}</span>
              <span className="barra" style={{ width: voters ? `${(count / voters) * 100}%` : 0 }} />
            </span>
            <span className="votos" title={who || undefined}>
              {count}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
