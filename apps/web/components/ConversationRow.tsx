"use client";

import type { Conversation, MessageSenderType, UpdateConversationPreferencesRequest } from "@messages/shared-types";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { formatListTime } from "../lib/labels";
import { useActivity } from "../lib/live";
import { useLongPress } from "../lib/longPress";
import { Avatar } from "./Avatar";
import { ArchiveIcon, BackIcon, BellOffIcon, ChevronIcon, PinIcon, Seal, Ticks } from "./Icons";
import { Popover } from "./Popover";
import { ActivityText } from "./ThreadHeader";

/** Opens the archived conversations, or goes back from them. */
export function ArchiveToggle({ open, count, onToggle }: { open: boolean; count: number; onToggle: () => void }) {
  if (!open && !count) return null;
  return (
    <button type="button" className="fila archivados" onClick={onToggle}>
      {open ? <BackIcon /> : <ArchiveIcon />}
      <span className="fila-texto">{open ? "Volver a los mensajes" : "Archivados"}</span>
      {!open && <span className="muted">{count}</span>}
    </button>
  );
}

/** One conversation in either inbox. `via` is the account it belongs to, for staff with several. */
export function ConversationRow({
  conversation: c,
  viewer,
  href,
  title,
  avatarName = title,
  avatarUrl,
  via,
  verified,
  active,
  onPreference,
}: {
  conversation: Conversation;
  viewer: MessageSenderType;
  href: string;
  title: string;
  /** Name whose initial stands in for a missing photo, when it is not the title. */
  avatarName?: string;
  avatarUrl?: string;
  via?: string;
  verified?: boolean;
  active: boolean;
  onPreference: (change: UpdateConversationPreferencesRequest) => void;
}) {
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const { typing } = useActivity(c.id);
  const press = useLongPress(setMenu);
  // The open thread marks its messages as read, so its count is stale by definition.
  const unread = active ? 0 : (c.unreadCount ?? 0);
  const mine = !c.matchedText && c.lastMessage?.senderType === viewer ? c.lastMessage.status : null;

  const option = (change: UpdateConversationPreferencesRequest, icon: ReactNode, label: string) => (
    <button
      type="button"
      onClick={() => {
        setMenu(null);
        onPreference(change);
      }}
    >
      {icon} {label}
    </button>
  );

  return (
    <li className="con-opciones">
      <Link
        className={unread ? "fila sin-leer" : "fila"}
        href={href}
        aria-current={active ? "page" : undefined}
        {...press}
      >
        <Avatar name={avatarName} url={avatarUrl} />
        <span className="fila-texto">
          <span>
            <strong className="recorta">{title}</strong>
            {verified && <Seal label="Verificada" />}
            {c.lastMessageAt && <time dateTime={c.lastMessageAt}>{formatListTime(c.lastMessageAt)}</time>}
          </span>
          <span className="muted">
            {mine && !typing && (
              <span className={mine === "read" ? "chulos leido" : "chulos"}>
                <Ticks double={mine !== "sent"} />
              </span>
            )}
            <span className="recorta">
              {typing ? (
                <ActivityText typing={typing} />
              ) : (
                (c.matchedText ?? c.lastMessagePreview ?? "Sin mensajes todavía")
              )}
            </span>
            <span className="marcas">
              {c.muted && (
                <span title="Silenciada">
                  <BellOffIcon />
                  <span className="visually-hidden">Silenciada</span>
                </span>
              )}
              {c.pinned && (
                <span title="Fijada">
                  <PinIcon />
                  <span className="visually-hidden">Fijada</span>
                </span>
              )}
              {unread > 0 && (
                <span className="cuenta">
                  {unread}
                  <span className="visually-hidden"> sin leer</span>
                </span>
              )}
            </span>
          </span>
          {via && <span className="muted">{via}</span>}
        </span>
      </Link>
      <button
        type="button"
        className="opciones-fila"
        aria-label={`Opciones de ${title}`}
        onClick={(e) => setMenu(e.currentTarget)}
      >
        <ChevronIcon />
      </button>
      {menu && (
        <Popover anchor={menu} align="right" label={`Opciones de ${title}`} onClose={() => setMenu(null)}>
          <div className="acciones-mensaje">
            {!c.archived && option({ pinned: !c.pinned }, <PinIcon />, c.pinned ? "Dejar de fijar" : "Fijar")}
            {option({ muted: !c.muted }, <BellOffIcon />, c.muted ? "Dejar de silenciar" : "Silenciar")}
            {option({ archived: !c.archived }, <ArchiveIcon />, c.archived ? "Desarchivar" : "Archivar")}
          </div>
        </Popover>
      )}
    </li>
  );
}
