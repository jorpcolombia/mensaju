import type { Metadata } from "next";
import { Directory } from "../../components/Directory";
import { SiteFooter } from "../../components/SiteFooter";
import { SiteHeader } from "../../components/SiteHeader";
import { getT } from "../../lib/i18nServer";

type Props = { searchParams: Promise<{ q?: string | string[] }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Directorio de organizaciones"),
    description: t("Encuentra una organización verificada y escríbele."),
    alternates: { canonical: "/directory" },
  };
}

/** The verified accounts that want to be found, to search for one and write to it. */
export default async function DirectoryPage({ searchParams }: Props) {
  const t = await getT();
  const { q } = await searchParams;
  return (
    <div className="comparar">
      <SiteHeader />
      <main>
        <div className="comparar-portada">
          <h1>{t("Directorio de organizaciones")}</h1>
          <p className="bajada">{t("Encuentra una organización verificada y escríbele.")}</p>
        </div>
        <div className="comparar-cuerpo">
          <Directory initialQuery={((Array.isArray(q) ? q[0] : q) ?? "").slice(0, 100)} />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
