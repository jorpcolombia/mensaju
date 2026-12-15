import type { Metadata } from "next";
import { LegalPage } from "../../components/LegalPage";
import { getT } from "../../lib/i18nServer";
import { PRIVACY } from "../../lib/legal";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Política de tratamiento de datos") };
}

export default function PrivacyPage() {
  return <LegalPage title="Política de tratamiento de datos" sections={PRIVACY} />;
}
