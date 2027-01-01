import type { Metadata } from "next";
import { LegalPage } from "../../components/LegalPage";
import { getT } from "../../lib/i18nServer";
import { DELETE_ACCOUNT } from "../../lib/legal";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Eliminar tu cuenta"),
    description: t("Cómo eliminar tu cuenta de Mensaju, qué datos se borran y cuáles se conservan."),
  };
}

/** Public, without signing in: Google Play links to it from the app's page. */
export default function DeleteAccountPage() {
  return <LegalPage title="Eliminar tu cuenta" sections={DELETE_ACCOUNT} />;
}
