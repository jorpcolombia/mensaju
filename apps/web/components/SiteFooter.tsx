"use client";

import { APP_NAME } from "@messages/shared-types";
import Link from "next/link";
import { COMPARISONS } from "../lib/comparisons";
import { LEGAL_EMAIL } from "../lib/legalEmail";
import { Brand } from "./Brand";
import { useT } from "./I18n";

/** Bottom of the public pages: sections, comparisons with other apps, legal documents and contact. */
export function SiteFooter() {
  const t = useT();
  return (
    <footer className="pie-sitio">
      <div className="pie-sitio-cuerpo">
        <div className="pie-sitio-marca">
          <Brand />
          <p>{t("Mensajes entre organizaciones verificadas y sus clientes.")}</p>
        </div>
        <nav aria-labelledby="pie-producto">
          <h2 id="pie-producto">{APP_NAME}</h2>
          <ul>
            <li>
              <Link href="/#people">{t("Personas")}</Link>
            </li>
            <li>
              <Link href="/#organizations">{t("Organizaciones")}</Link>
            </li>
            <li>
              <Link href="/#industries">{t("Industrias")}</Link>
            </li>
            <li>
              <Link href="/pricing">{t("Precios")}</Link>
            </li>
            <li>
              <Link href="/directory">{t("Directorio de organizaciones")}</Link>
            </li>
            <li>
              <Link href="/docs">{t("Documentación de la API")}</Link>
            </li>
          </ul>
        </nav>
        <nav aria-labelledby="pie-comparaciones">
          <h2 id="pie-comparaciones">{t("Comparaciones")}</h2>
          <ul>
            {COMPARISONS.map(({ slug, name }) => (
              <li key={slug}>
                <Link href={`/compare/${slug}`}>{t("{0} o {1}", APP_NAME, name)}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-labelledby="pie-legal">
          <h2 id="pie-legal">{t("Legal")}</h2>
          <ul>
            <li>
              <Link href="/terms">{t("Términos y condiciones")}</Link>
            </li>
            <li>
              <Link href="/privacy">{t("Política de datos")}</Link>
            </li>
            <li>
              <Link href="/delete-account">{t("Eliminar tu cuenta")}</Link>
            </li>
          </ul>
        </nav>
        <div>
          <h2>{t("Contacto")}</h2>
          <ul>
            <li>
              <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>
            </li>
          </ul>
        </div>
      </div>
      <p className="pie-sitio-final">
        © {new Date().getFullYear()} {APP_NAME}
      </p>
    </footer>
  );
}
