"use client";

import { Show, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { AccountSwitcher } from "./AccountSwitcher";
import { Brand } from "./Brand";
import { LanguageMenu } from "./LanguageMenu";
import { ThemeMenu } from "./ThemeMenu";
import { useT } from "./I18n";

/** Top bar of the public pages. */
export function SiteHeader({ current }: { current?: "pricing" }) {
  const t = useT();
  return (
    <header className="barra">
      <Brand />
      <nav aria-label={t("Secciones")}>
        <Link href="/#people">{t("Personas")}</Link>
        <Link href="/#organizations">{t("Organizaciones")}</Link>
        <Link href="/pricing" aria-current={current === "pricing" ? "page" : undefined}>
          {t("Precios")}
        </Link>
      </nav>
      <div className="fin">
        <ThemeMenu />
        <LanguageMenu />
        <Show when="signed-out">
          <Link className="btn small mango" href="/login">
            {t("Ingresar")}
          </Link>
        </Show>
        <Show when="signed-in">
          <AccountSwitcher />
          <UserButton />
        </Show>
      </div>
    </header>
  );
}
