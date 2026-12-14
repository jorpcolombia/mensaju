"use client";

import Link from "next/link";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { VerificationCard } from "../../../../../components/VerificationCard";
import { useT } from "../../../../../components/I18n";

export default function AccountVerificationPage() {
  const t = useT();
  const { account, path, call, run } = useAccountSettings();

  if (account.ownerType === "organization") {
    return (
      <section>
        <h2>{t("Verificación")}</h2>
        <p>
          {account.approvalStatus === "approved"
            ? t("Esta cuenta está verificada porque su organización lo está.")
            : t("Las cuentas se verifican junto con su organización.")}
        </p>
        <p>
          <Link href={`/panel/organizations/${account.organizationId}/verification`}>
            {t("Ver la verificación de la organización")}
          </Link>
        </p>
      </section>
    );
  }

  return (
    <VerificationCard
      about="Cuéntanos sobre tu cuenta"
      status={account.approvalStatus}
      requestedAt={account.verificationRequestedAt}
      decisionNote={account.decisionNote}
      canRequest
      onRequest={(note) =>
        run(
          () => call(`${path}/verification`, "POST", note ? { note } : {}),
          t("Solicitud enviada. Te avisaremos por correo cuando haya una decisión."),
        )
      }
    />
  );
}
