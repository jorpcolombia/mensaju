"use client";

import { APP_NAME } from "@messages/shared-types";
import Link from "next/link";
import { LEGAL_EMAIL } from "../lib/legal";
import { Brand } from "./Brand";
import { useT } from "./I18n";

/** Bottom of the public pages: sections, legal documents and contact. */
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
              <Link href="/#personas">{t("Personas")}</Link>
            </li>
            <li>
              <Link href="/#organizaciones">{t("Organizaciones")}</Link>
            </li>
            <li>
              <Link href="/precios">{t("Precios")}</Link>
            </li>
            <li>
              <Link href="/documentacion">{t("Documentación de la API")}</Link>
            </li>
          </ul>
        </nav>
        <nav aria-labelledby="pie-legal">
          <h2 id="pie-legal">{t("Legal")}</h2>
          <ul>
            <li>
              <Link href="/terminos">{t("Términos y condiciones")}</Link>
            </li>
            <li>
              <Link href="/privacidad">{t("Política de datos")}</Link>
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
