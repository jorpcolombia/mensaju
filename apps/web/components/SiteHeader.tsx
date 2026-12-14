import { Show, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { AccountSwitcher } from "./AccountSwitcher";
import { Brand } from "./Brand";

/** Top bar of the public pages. */
export function SiteHeader({ current }: { current?: "precios" }) {
  return (
    <header className="barra">
      <Brand />
      <nav aria-label="Secciones">
        <Link href="/#organizaciones">Organizaciones</Link>
        <Link href="/#personas">Personas</Link>
        <Link href="/precios" aria-current={current === "precios" ? "page" : undefined}>
          Precios
        </Link>
      </nav>
      <div className="fin">
        <Show when="signed-in">
          <AccountSwitcher />
          <UserButton />
        </Show>
      </div>
    </header>
  );
}
