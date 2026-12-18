import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "../../components/Brand";
import { getT } from "../../lib/i18nServer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Entra en tu celular"), robots: { index: false } };
}

/**
 * Where a camera that is not the app's lands after scanning the QR of `/account` (its secret, after
 * `#`, never reaches us): it says to scan it from the app.
 */
export default async function QrPage() {
  const t = await getT();
  return (
    <div className="umbral">
      <header className="barra">
        <Brand />
      </header>
      <main>
        <h1>{t("Escanéalo desde la app")}</h1>
        <p className="muted">
          {t("Este código sirve para entrar a la app de Mensaju. Ábrela en tu celular, toca «Entrar con código QR» y escanéalo desde ahí.")}
        </p>
        <p>
          <Link href="/login">{t("Entrar desde este navegador")}</Link>
        </p>
      </main>
    </div>
  );
}
