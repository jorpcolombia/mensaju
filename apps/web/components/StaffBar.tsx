"use client";

import { Show, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Text } from "../lib/i18n";
import { useAccountLanguage } from "../lib/language";
import { useMe } from "../lib/me";
import { AccountSwitcher } from "./AccountSwitcher";
import { Brand } from "./Brand";
import { useT } from "./I18n";
import { LanguageMenu } from "./LanguageMenu";

type StaffLink = { href: string; label: Text };

const STAFF_LINKS: StaffLink[] = [
  { href: "/conversations", label: "Mensajes" },
  { href: "/panel", label: "Cuentas" },
];
const ADMIN_LINKS: StaffLink[] = [
  { href: "/admin/organizations", label: "Organizaciones" },
  { href: "/admin/accounts", label: "Cuentas personales" },
  { href: "/admin/reports", label: "Reportes" },
];

/** Top bar for signed-in staff (`admin` switches it to the reviewers' sections). */
export function StaffBar({ admin }: { admin?: boolean }) {
  const t = useT();
  const pathname = usePathname();
  const { me } = useMe();
  // Reviewers choose theirs in the menu.
  useAccountLanguage(admin ? null : me);
  return (
    <header className="barra">
      <Brand href={admin ? "/admin" : "/"} />
      <Show when="signed-in">
        <nav aria-label={t("Principal")}>
          {(admin ? ADMIN_LINKS : STAFF_LINKS).map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname.startsWith(href) ? "page" : undefined}>
              {t(label)}
            </Link>
          ))}
        </nav>
        <div className="fin">
          {!admin && <AccountSwitcher />}
          {/* Otherwise it is chosen in the settings of the organization or account. */}
          {(admin || me?.accounts.length === 0) && <LanguageMenu />}
          <UserButton />
        </div>
      </Show>
    </header>
  );
}
