"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Brand } from "../../components/Brand";
import { CustomerLogin } from "../../components/CustomerLogin";
import { useT } from "../../components/I18n";
import { LanguageMenu } from "../../components/LanguageMenu";
import { useCustomerSession } from "../../lib/customerAuth";

/** The one way in, for people and for teams: with their phone, or with Google or their email. A phone code also opens a Clerk session (`signInTicket`), so both end up the same. */
export default function EnterPage() {
  const t = useT();
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { session, ready } = useCustomerSession();
  // Whoever is already in goes straight to their messages.
  const inside = isSignedIn || (ready && session && !session.clerk);
  useEffect(() => {
    if (inside) router.replace("/conversations");
  }, [inside, router]);

  return (
    <div className="umbral">
      <header className="barra">
        <Brand />
        <div className="fin">
          <LanguageMenu />
        </div>
      </header>
      <main>
        {inside ? (
          <p className="muted">{t("Cargando…")}</p>
        ) : (
          <CustomerLogin onDone={() => router.replace("/conversations")}>
            <h1>{t("Entra a tus mensajes")}</h1>
            <p className="muted">
              {t("Con tu número de celular, con Google o con tu correo. Es la misma entrada para personas y organizaciones.")}
            </p>
          </CustomerLogin>
        )}
      </main>
    </div>
  );
}
