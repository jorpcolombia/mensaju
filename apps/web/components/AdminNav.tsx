"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Text } from "../lib/i18n";
import { useT } from "./I18n";

const SECTIONS: { href: string; label: Text }[] = [
  { href: "/admin/organizations", label: "Organizaciones" },
  { href: "/admin/accounts", label: "Cuentas personales" },
  { href: "/admin/names", label: "Nombres" },
  { href: "/admin/reports", label: "Reportes" },
  { href: "/admin/search", label: "Buscar" },
];

/** The sections of the review, under the bar every signed-in page shares. */
export function AdminNav() {
  const t = useT();
  const pathname = usePathname();
  return (
    <nav className="subnav" aria-label={t("Revisión")}>
      {SECTIONS.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={pathname.startsWith(href) ? "page" : undefined}>
          {t(label)}
        </Link>
      ))}
    </nav>
  );
}
