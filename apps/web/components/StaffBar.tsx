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
import { ThemeMenu } from "./ThemeMenu";

type StaffLink = { href: string; label: Text };

const STAFF_LINKS: StaffLink[] = [
  { href: "/conversations", label: "Mensajes" },
  { href: "/panel", label: "Cuentas" },
];
/** Only for platform admins, who review organizations and accounts. */
export const REVIEW_LINK: StaffLink = { href: "/admin", label: "Revisión" };

/** Top bar of every signed-in page; `admin` while in the review sections. */
export function StaffBar({ admin }: { admin?: boolean }) {
  const t = useT();
  const pathname = usePathname();
  const { me } = useMe();
  // Reviewers choose theirs in the menu.
  useAccountLanguage(admin ? null : me);
  const links = me?.isAdmin || admin ? [...STAFF_LINKS, REVIEW_LINK] : STAFF_LINKS;
  return (
    <header className="barra">
      <Brand />
      <Show when="signed-in">
        <nav aria-label={t("Principal")}>
          {links.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname.startsWith(href) ? "page" : undefined}>
              {t(label)}
            </Link>
          ))}
        </nav>
        <div className="fin">
          <AccountSwitcher />
          {/* Otherwise it is chosen in the settings of the organization or account. */}
          {(admin || me?.accounts.length === 0) && <LanguageMenu />}
          <ThemeMenu />
          <UserButton />
        </div>
      </Show>
    </header>
  );
}
