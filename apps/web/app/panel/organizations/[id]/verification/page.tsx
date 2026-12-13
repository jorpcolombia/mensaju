"use client";

import { useOrganizationSettings } from "../../../../../components/settings/OrganizationSettings";
import { VerificationCard } from "../../../../../components/VerificationCard";

export default function OrganizationVerificationPage() {
  const { organization, path, call, run } = useOrganizationSettings();
  return (
    <VerificationCard
      subject="tu organización"
      status={organization.approvalStatus}
      requestedAt={organization.verificationRequestedAt}
      decisionNote={organization.decisionNote}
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
