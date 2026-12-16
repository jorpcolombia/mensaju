import type { Metadata } from "next";
import { ApiDocs } from "../../components/ApiDocs";
import { SiteFooter } from "../../components/SiteFooter";
import { SiteHeader } from "../../components/SiteHeader";
import { getT } from "../../lib/i18nServer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Documentación de la API"),
    description: t("Envía y lee los mensajes de una cuenta desde tu propio servidor."),
  };
}

/** The API documentation, open to anyone. Organization admins also see it in their settings. */
export default function PublicApiDocsPage() {
  return (
    <div className="legal">
      <SiteHeader />
      <main className="documentacion">
        <ApiDocs />
      </main>
      <SiteFooter />
    </div>
  );
}
