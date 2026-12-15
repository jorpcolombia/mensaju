"use client";

import { LanguageMenu } from "../../components/LanguageMenu";
import { useRouter } from "next/navigation";
import { Brand } from "../../components/Brand";
import { CustomerLogin } from "../../components/CustomerLogin";
import { useT } from "../../components/I18n";

export default function CustomerLoginPage() {
  const t = useT();
  const router = useRouter();
  return (
    <div className="umbral">
      <header className="barra">
        <Brand />
        <div className="fin">
          <LanguageMenu />
        </div>
      </header>
      <main>
        <CustomerLogin onDone={() => router.push("/c/conversations")}>
          <h1>{t("Entra a tus mensajes")}</h1>
          <p className="muted">{t("Escribe tu número de celular y te enviamos un código para entrar.")}</p>
        </CustomerLogin>
      </main>
    </div>
  );
}
