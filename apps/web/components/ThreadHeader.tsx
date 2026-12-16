"use client";

import type { TypingKind } from "@messages/shared-types";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatLastSeen } from "../lib/labels";
import { useActivity } from "../lib/live";
import { Avatar } from "./Avatar";
import { BackIcon, InfoIcon, SearchIcon, Seal } from "./Icons";
import { useT } from "./I18n";

export function ActivityText({ typing }: { typing: TypingKind }) {
  const t = useT();
  return <span className="escribiendo">{typing === "audio" ? t("grabando audio…") : t("escribiendo…")}</span>;
}

export function ThreadHeader({
  conversationId,
  backHref,
  title,
  subtitle,
  avatarName = title,
  avatarUrl,
  verified,
  lastSeenAt,
  searching,
  onSearch,
  onInfo,
  children,
}: {
  conversationId: string;
  backHref: string;
  title: string;
  subtitle?: string;
  /** Name whose initial stands in for a missing photo, when it is not the title. */
  avatarName?: string;
  avatarUrl?: string;
  verified?: boolean;
  /** When the other side was last here, shown while they are not. */
  lastSeenAt?: string;
  searching: boolean;
  onSearch: () => void;
  /** Opens what the conversation keeps: media, documents, links and stars. */
  onInfo?: () => void;
  /** Actions on the thread. */
  children?: ReactNode;
}) {
  const t = useT();
  const { typing, online } = useActivity(conversationId);
  return (
    <header className="hilo-cabeza">
      <Link className="volver" href={backHref} aria-label={t("Volver a los mensajes")}>
        <BackIcon />
      </Link>
      <Avatar name={avatarName} url={avatarUrl} />
      <div>
        <h2>
          {title} {verified && <Seal label={t("Verificada")} />}
        </h2>
        <div className="muted" role="status">
          {/* Being online doesn't hide the subtitle: on the team's side it says which account answers. */}
          {typing ? (
            <ActivityText typing={typing} />
          ) : online ? (
            subtitle ? t("En línea · {0}", subtitle) : t("En línea")
          ) : lastSeenAt ? (
            subtitle ? (
              `${formatLastSeen(t, lastSeenAt)} · ${subtitle}`
            ) : (
              formatLastSeen(t, lastSeenAt)
            )
          ) : (
            subtitle
          )}
        </div>
      </div>
      <button
        type="button"
        className="redondo"
        aria-label={t("Buscar en esta conversación")}
        aria-expanded={searching}
        onClick={onSearch}
      >
        <SearchIcon />
      </button>
      {onInfo && (
        <button type="button" className="redondo" aria-label={t("Info del chat")} onClick={onInfo}>
          <InfoIcon />
        </button>
      )}
      {children}
    </header>
  );
}
