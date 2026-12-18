import { Show } from "@clerk/nextjs";
import { APP_NAME } from "@messages/shared-types";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SignIn } from "../../../components/SignIn";
import { SiteFooter } from "../../../components/SiteFooter";
import { SiteHeader } from "../../../components/SiteHeader";
import { COMPARISONS, findComparison } from "../../../lib/comparisons";
import { getT } from "../../../lib/i18nServer";
import { allowance } from "../../../lib/plans";

type Props = { params: Promise<{ app: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => COMPARISONS.map(({ slug }) => ({ app: slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const comparison = findComparison((await params).app);
  if (!comparison) return {};
  const t = await getT();
  return { title: t("{0} o {1}", APP_NAME, comparison.name), description: t(comparison.summary) };
}

/** Mensaju beside another messaging app: what each one is for, row by row, and when to choose either. */
export default async function ComparePage({ params }: Props) {
  const comparison = findComparison((await params).app);
  if (!comparison) notFound();
  const t = await getT();
  const freeContacts = allowance(t, "free").contactsPerMonth;
  const { name } = comparison;
  return (
    <div className="comparar">
      <SiteHeader />
      <main>
        <div className="comparar-portada">
          <p className="comparar-antetitulo">{t("Comparación")}</p>
          <h1>{t("{0} o {1}", APP_NAME, name)}</h1>
          <p className="bajada">{t(comparison.summary)}</p>
        </div>

        <div className="comparar-cuerpo">
          <section aria-labelledby="titulo-diferencias">
            <h2 id="titulo-diferencias">{t("Lo que cambia")}</h2>
            <table className="comparar-tabla">
              <thead>
                <tr>
                  <td />
                  <th scope="col">{APP_NAME}</th>
                  <th scope="col">{name}</th>
                </tr>
              </thead>
              <tbody>
                {comparison.rows.map(({ aspect, mensaju, other }) => (
                  <tr key={aspect}>
                    <th scope="row">{t(aspect)}</th>
                    <td data-app={APP_NAME}>{t(mensaju, freeContacts)}</td>
                    <td data-app={name}>{t(other)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="comparar-eleccion">
            <section aria-labelledby="titulo-elegir-mensaju">
              <h2 id="titulo-elegir-mensaju">{t("Te conviene {0} si…", APP_NAME)}</h2>
              <ul>
                {comparison.chooseMensaju.map((reason) => (
                  <li key={reason}>{t(reason)}</li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="titulo-elegir-otra">
              <h2 id="titulo-elegir-otra">{t("Te conviene {0} si…", name)}</h2>
              <ul>
                {comparison.chooseOther.map((reason) => (
                  <li key={reason}>{t(reason)}</li>
                ))}
              </ul>
            </section>
          </div>

          <section className="comparar-cta" aria-labelledby="titulo-probar">
            <div>
              <h2 id="titulo-probar">{t("Pruébalo con tus clientes")}</h2>
              <p>
                {t("El plan gratis incluye {0} contactos al mes, la API y el MCP.", freeContacts)}
              </p>
            </div>
            <div className="acciones">
              <Show when="signed-out">
                <SignIn
                  label={t("Crear mi organización")}
                  className="btn primary"
                  redirectUrl="/panel"
                />
              </Show>
              <Show when="signed-in">
                <Link className="btn primary" href="/panel">
                  {t("Ir a mis cuentas")}
                </Link>
              </Show>
              <Link className="btn" href="/pricing">
                {t("Ver precios")}
              </Link>
            </div>
          </section>

          <nav className="comparar-otras" aria-labelledby="titulo-otras">
            <h2 id="titulo-otras">{t("Otras comparaciones")}</h2>
            <ul>
              {COMPARISONS.filter((other) => other.slug !== comparison.slug).map((other) => (
                <li key={other.slug}>
                  <Link className="btn small" href={`/compare/${other.slug}`}>
                    {t("{0} o {1}", APP_NAME, other.name)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <p className="muted comparar-nota">
            {t(
              "Lo que decimos de cada aplicación sale de su información pública a diciembre de 2026 y puede cambiar. Sus nombres y marcas son de sus dueños, que no tienen relación con {0}.",
              APP_NAME,
            )}
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
