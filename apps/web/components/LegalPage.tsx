import Link from "next/link";
import type { Text } from "../lib/i18n";
import { getT } from "../lib/i18nServer";
import { LEGAL_EMAIL, LEGAL_UPDATED, type LegalSection } from "../lib/legal";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/** The terms, the data policy or how to delete an account: a title, then numbered sections with an index. */
export async function LegalPage({ title, sections }: { title: Text; sections: LegalSection[] }) {
  const t = await getT();
  const values = [
    <a key="correo" href={`mailto:${LEGAL_EMAIL}`}>
      {LEGAL_EMAIL}
    </a>,
    <Link key="politica" href="/privacy">
      {t("Política de tratamiento de datos")}
    </Link>,
    <Link key="eliminar" href="/delete-account">
      {t("Eliminar tu cuenta")}
    </Link>,
    <Link key="cuenta" href="/account">
      mensaju.com/account
    </Link>,
    <Link key="entrar" href="/login">
      mensaju.com/login
    </Link>,
  ];
  return (
    <div className="legal">
      <SiteHeader />
      <main className="legal-cuerpo">
        <h1>{t(title)}</h1>
        <p className="muted">
          {t(
            "Última actualización: {0}",
            LEGAL_UPDATED.toLocaleDateString(t.locale, { dateStyle: "long" }),
          )}
        </p>
        <nav aria-label={t("Contenido")} className="legal-indice">
          <ol>
            {sections.map((section, i) => (
              <li key={section.title}>
                <a href={`#seccion-${i + 1}`}>{t(section.title)}</a>
              </li>
            ))}
          </ol>
        </nav>
        {sections.map((section, i) => (
          <section key={section.title} id={`seccion-${i + 1}`} aria-labelledby={`titulo-${i + 1}`}>
            <h2 id={`titulo-${i + 1}`}>
              {i + 1}. {t(section.title)}
            </h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{t.rich(paragraph, ...values)}</p>
            ))}
            {section.list && (
              <ul>
                {section.list.map((item) => (
                  <li key={item}>{t.rich(item, ...values)}</li>
                ))}
              </ul>
            )}
            {section.steps && (
              <ol>
                {section.steps.map((step) => (
                  <li key={step}>{t.rich(step, ...values)}</li>
                ))}
              </ol>
            )}
            {section.after?.map((paragraph) => (
              <p key={paragraph}>{t.rich(paragraph, ...values)}</p>
            ))}
          </section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}
