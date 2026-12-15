"use client";

import { Show, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { AccountSwitcher } from "./AccountSwitcher";
import { Brand } from "./Brand";
import { LanguageMenu } from "./LanguageMenu";
import { SignIn } from "./SignIn";
import { useT } from "./I18n";

/** Top bar of the public pages. */
export function SiteHeader({ current }: { current?: "precios" }) {
  const t = useT();
  return (
    <header className="barra">
      <Brand />
      <nav aria-label={t("Secciones")}>
        <Link href="/#personas">{t("Personas")}</Link>
        <Link href="/#organizaciones">{t("Organizaciones")}</Link>
        <Link href="/precios" aria-current={current === "precios" ? "page" : undefined}>
          {t("Precios")}
        </Link>
      </nav>
      <div className="fin">
        <LanguageMenu />
        <Show when="signed-out">
          <SignIn label={t("Ingresar")} className="btn small mango" redirectUrl="/conversations" />
        </Show>
        <Show when="signed-in">
          <AccountSwitcher />
          <UserButton />
        </Show>
      </div>
    </header>
  );
}
