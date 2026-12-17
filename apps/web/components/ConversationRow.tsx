"use client";

import { translatePreview } from "@messages/shared-types";
import type { Conversation, Label, MessageSenderType, UpdateConversationPreferencesRequest } from "@messages/shared-types";
import { LabelChip } from "./LabelChip";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatListTime } from "../lib/labels";
import { prefetchMessages } from "../lib/messageCache";
import { useActivity } from "../lib/live";
import { useLongPress } from "../lib/longPress";
import { Avatar } from "./Avatar";
import { ArchiveIcon, BackIcon, BellOffIcon, ChatIcon, ChevronIcon, PinIcon, Seal, Ticks } from "./Icons";
import { Popover } from "./Popover";
import { ActivityText } from "./ThreadHeader";
import { useT } from "./I18n";

/** Opens the archived conversations, or goes back from them. */
export function ArchiveToggle({ open, count, onToggle }: { open: boolean; count: number; onToggle: () => void }) {
  const t = useT();
  if (!open && !count) return null;
  return (
    <button type="button" className="fila archivados" onClick={onToggle}>
      {open ? <BackIcon /> : <ArchiveIcon />}
      <span className="fila-texto">{open ? t("Volver a los mensajes") : t("Archivados")}</span>
      {!open && <span className="muted">{count}</span>}
    </button>
  );
}

/** How long the pointer rests on a row before its thread is asked for. */
const HOVER_MS = 100;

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
  labels = [],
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
  /** The team's labels on it. */
  labels?: Label[];
}) {
  const t = useT();
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const { typing } = useActivity(c.id);
  const press = useLongPress(setMenu);
  // The pointer reaching the row, or a finger touching it, comes a moment before the click.
  const prefetch = () => {
    clearTimeout(hover.current);
    if (!active) prefetchMessages(c.id, viewer);
  };
  // A pointer only passing over the list on its way elsewhere asks for nothing.
  const hover = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The open thread marks its messages as read, so its count is stale by definition.
  const unread = active ? 0 : (c.unreadCount ?? 0);
  const marked = !active && !unread && c.markedUnread;
  // Opening it is what the mark waited for; a mark made from inside the open thread waits for the next time.
  const wasActive = useRef(false);
  useEffect(() => {
    if (active && !wasActive.current && c.markedUnread) onPreference({ unread: false });
    wasActive.current = active;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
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
        className={unread || marked ? "fila sin-leer" : "fila"}
        href={href}
        aria-current={active ? "page" : undefined}
        {...press}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") hover.current = setTimeout(prefetch, HOVER_MS);
        }}
        onPointerLeave={() => {
          clearTimeout(hover.current);
          press.onPointerLeave();
        }}
        onPointerDown={(e) => {
          prefetch();
          press.onPointerDown(e);
        }}
        onFocus={prefetch}
      >
        <Avatar name={avatarName} url={avatarUrl} />
        <span className="fila-texto">
          <span>
            <strong className="recorta">{title}</strong>
            {verified && <Seal label={t("Verificada")} />}
            {c.lastMessageAt && <time dateTime={c.lastMessageAt}>{formatListTime(t, c.lastMessageAt)}</time>}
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
                (c.matchedText ??
                (c.lastMessagePreview ? translatePreview(c.lastMessagePreview, t.language) : t("Sin mensajes todavía")))
              )}
            </span>
            <span className="marcas">
              {labels.slice(0, 2).map((label) => (
                <LabelChip key={label.id} label={label} />
              ))}
              {labels.length > 2 && <span className="muted">+{labels.length - 2}</span>}
              {viewer === "agent" && (c.blocked || c.requestPending) && (
                <span className="etiqueta" title={c.blocked ? t("Esta persona bloqueó la cuenta") : t("Aún no acepta tus mensajes")}>
                  {c.blocked ? t("Bloqueada") : t("Sin aceptar")}
                </span>
              )}
              {c.muted && (
                <span title={t("Silenciada")}>
                  <BellOffIcon />
                  <span className="visually-hidden">{t("Silenciada")}</span>
                </span>
              )}
              {c.pinned && (
                <span title={t("Fijada")}>
                  <PinIcon />
                  <span className="visually-hidden">{t("Fijada")}</span>
                </span>
              )}
              {marked && (
                <span className="cuenta marcada">
                  <span className="visually-hidden">{t("Marcada como no leída")}</span>
                </span>
              )}
              {unread > 0 && (
                <span className="cuenta">
                  {unread}
                  <span className="visually-hidden"> {t("sin leer")}</span>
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
        aria-label={t("Opciones de {0}", title)}
        onClick={(e) => setMenu(e.currentTarget)}
      >
        <ChevronIcon />
      </button>
      {menu && (
        <Popover anchor={menu} align="right" label={t("Opciones de {0}", title)} onClose={() => setMenu(null)}>
          <div className="acciones-mensaje">
            {!c.archived && option({ pinned: !c.pinned }, <PinIcon />, c.pinned ? t("Dejar de fijar") : t("Fijar"))}
            {unread || c.markedUnread
              ? option({ unread: false }, <ChatIcon />, t("Marcar como leída"))
              : option({ unread: true }, <ChatIcon />, t("Marcar como no leída"))}
            {option({ muted: !c.muted }, <BellOffIcon />, c.muted ? t("Dejar de silenciar") : t("Silenciar"))}
            {option({ archived: !c.archived }, <ArchiveIcon />, c.archived ? t("Desarchivar") : t("Archivar"))}
          </div>
        </Popover>
      )}
    </li>
  );
}
