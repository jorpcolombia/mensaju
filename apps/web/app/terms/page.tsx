import type { Metadata } from "next";
import { LegalPage } from "../../components/LegalPage";
import { getT } from "../../lib/i18nServer";
import { TERMS } from "../../lib/legal";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Términos y condiciones") };
}

export default function TermsPage() {
  return <LegalPage title="Términos y condiciones" sections={TERMS} />;
}
