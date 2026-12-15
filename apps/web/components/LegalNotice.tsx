"use client";

import Link from "next/link";
import { useT } from "./I18n";

/** The line beside every way in: entering means accepting the terms and the data policy. */
export function LegalNotice() {
  const t = useT();
  return (
    <p className="aviso-legal">
      {t.rich(
        "Al continuar aceptas los {0} y la {1}.",
        <Link href="/terminos">{t("Términos y condiciones")}</Link>,
        <Link href="/privacidad">{t("Política de datos")}</Link>,
      )}
    </p>
  );
}
