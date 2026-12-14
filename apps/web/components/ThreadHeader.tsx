"use client";

import type { TypingKind } from "@messages/shared-types";
import Link from "next/link";
import type { ReactNode } from "react";
import { useActivity } from "../lib/live";
import { Avatar } from "./Avatar";
import { BackIcon, SearchIcon, Seal } from "./Icons";

export function ActivityText({ typing }: { typing: TypingKind }) {
  return <span className="escribiendo">{typing === "audio" ? "grabando audio…" : "escribiendo…"}</span>;
}

export function ThreadHeader({
  conversationId,
  backHref,
  title,
  subtitle,
  avatarName = title,
  avatarUrl,
  verified,
  searching,
  onSearch,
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
  searching: boolean;
  onSearch: () => void;
  /** Actions on the thread. */
  children?: ReactNode;
}) {
  const { typing, online } = useActivity(conversationId);
  return (
    <header className="hilo-cabeza">
      <Link className="volver" href={backHref} aria-label="Volver a los mensajes">
        <BackIcon />
      </Link>
      <Avatar name={avatarName} url={avatarUrl} />
      <div>
        <h2>
          {title} {verified && <Seal label="Verificada" />}
        </h2>
        <div className="muted" role="status">
          {typing ? <ActivityText typing={typing} /> : online ? "En línea" : subtitle}
        </div>
      </div>
      <button
        type="button"
        className="redondo"
        aria-label="Buscar en esta conversación"
        aria-expanded={searching}
        onClick={onSearch}
      >
        <SearchIcon />
      </button>
      {children}
    </header>
  );
}
