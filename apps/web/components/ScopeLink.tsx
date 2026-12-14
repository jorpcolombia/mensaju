"use client";

import Link from "next/link";
import { setScope, type Scope } from "../lib/scope";
import { useT } from "./I18n";

/** Opens the inbox with the messages of one account, or of one whole organization. */
export function ScopeLink({ scope, name }: { scope: NonNullable<Scope>; name: string }) {
  const t = useT();
  return (
    <Link
      className="btn small primary"
      href="/conversations"
      aria-label={t("Ver los mensajes de {0}", name)}
      onClick={() => setScope(scope)}
    >
      {t("Ver mensajes")}
    </Link>
  );
}
