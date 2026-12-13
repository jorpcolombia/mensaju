"use client";

import Link from "next/link";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { VerificationCard } from "../../../../../components/VerificationCard";

export default function AccountVerificationPage() {
  const { account, path, call, run } = useAccountSettings();

  if (account.ownerType === "organization") {
    return (
      <section>
        <h2>Verificación</h2>
        <p>
          {account.approvalStatus === "approved"
            ? "Esta cuenta está verificada porque su organización lo está."
            : "Las cuentas se verifican junto con su organización."}
        </p>
        <p>
          <Link href={`/panel/organizations/${account.organizationId}/verification`}>
            Ver la verificación de la organización
          </Link>
        </p>
      </section>
    );
  }

  return (
    <VerificationCard
      subject="tu cuenta"
      status={account.approvalStatus}
      requestedAt={account.verificationRequestedAt}
      decisionNote={account.decisionNote}
      canRequest
      onRequest={(note) =>
        run(
          () => call(`${path}/verification`, "POST", note ? { note } : {}),
          "Solicitud enviada. Te avisaremos por correo cuando haya una decisión.",
        )
      }
    />
  );
}
