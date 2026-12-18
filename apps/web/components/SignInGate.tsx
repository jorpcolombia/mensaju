"use client";

import type { Text } from "../lib/i18n";
import { Brand } from "./Brand";
import { SignIn } from "./SignIn";
import { LanguageMenu } from "./LanguageMenu";
import { ThemeMenu } from "./ThemeMenu";
import { LegalNotice } from "./LegalNotice";
import { useT } from "./I18n";

/** What a signed-out visitor sees on any staff page. */
export function SignInGate({ title, text }: { title: Text; text: Text }) {
  const t = useT();
  return (
    <div className="umbral">
      <header className="barra">
        <Brand />
        <div className="fin">
          <ThemeMenu />
          <LanguageMenu />
        </div>
      </header>
      <main>
        <h1>{t(title)}</h1>
        <p className="muted">{t(text)}</p>
        <div className="pila">
          <SignIn label={t("Entrar o crear usuario")} />
          <LegalNotice />
        </div>
      </main>
    </div>
  );
}
