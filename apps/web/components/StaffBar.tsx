"use client";

import { Show, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccountSwitcher } from "./AccountSwitcher";
import { Brand } from "./Brand";

const STAFF_LINKS = [
  { href: "/conversations", label: "Mensajes" },
  { href: "/panel", label: "Organizaciones" },
  { href: "/docs", label: "API" },
];
const ADMIN_LINKS = [
  { href: "/admin/organizations", label: "Organizaciones" },
  { href: "/admin/accounts", label: "Cuentas personales" },
];

/** Top bar for signed-in staff (`admin` switches it to the reviewers' sections). */
export function StaffBar({ admin }: { admin?: boolean }) {
  const pathname = usePathname();
  return (
    <header className="barra">
      <Brand href={admin ? "/admin" : "/"} />
      <Show when="signed-in">
        <nav aria-label="Principal">
          {(admin ? ADMIN_LINKS : STAFF_LINKS).map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname.startsWith(href) ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="fin">
          {!admin && <AccountSwitcher />}
          <UserButton />
        </div>
      </Show>
    </header>
  );
}
