"use client";

import Link from "next/link";
import { SearchIcon } from "./Icons";
import { useT } from "./I18n";

/** At the end of an inbox: where to find an organization to write to. */
export function DirectoryLink() {
  const t = useT();
  return (
    <Link className="fila al-directorio" href="/directory">
      <SearchIcon />
      <span className="fila-texto">
        <strong>{t("Directorio de organizaciones")}</strong>
        <span className="muted">{t("Busca a quién escribirle")}</span>
      </span>
    </Link>
  );
}
