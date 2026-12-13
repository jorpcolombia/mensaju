import type { Conversation } from "@messages/shared-types";
import Link from "next/link";
import { formatListTime } from "../lib/labels";
import { Avatar } from "./Avatar";
import { Seal } from "./Icons";

/** One conversation in either inbox. `via` is the account it belongs to, for staff with several. */
export function ConversationRow({
  conversation: c,
  href,
  title,
  avatarName = title,
  avatarUrl,
  via,
  verified,
  active,
}: {
  conversation: Conversation;
  href: string;
  title: string;
  /** Name whose initial stands in for a missing photo, when it is not the title. */
  avatarName?: string;
  avatarUrl?: string;
  via?: string;
  verified?: boolean;
  active: boolean;
}) {
  // The open thread marks its messages as read, so its count is stale by definition.
  const unread = active ? 0 : (c.unreadCount ?? 0);
  return (
    <li>
      <Link className={unread ? "fila sin-leer" : "fila"} href={href} aria-current={active ? "page" : undefined}>
        <Avatar name={avatarName} url={avatarUrl} />
        <span className="fila-texto">
          <span>
            <strong className="recorta">{title}</strong>
            {verified && <Seal label="Verificada" />}
            {c.lastMessageAt && <time dateTime={c.lastMessageAt}>{formatListTime(c.lastMessageAt)}</time>}
          </span>
          <span className="muted">
            <span className="recorta">{c.matchedText ?? c.lastMessagePreview ?? "Sin mensajes todavía"}</span>
            {unread > 0 && (
              <span className="cuenta">
                {unread}
                <span className="visually-hidden"> sin leer</span>
              </span>
            )}
          </span>
          {via && <span className="muted">{via}</span>}
        </span>
      </Link>
    </li>
  );
}
