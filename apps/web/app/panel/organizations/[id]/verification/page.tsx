"use client";

import { useOrganizationSettings } from "../../../../../components/settings/OrganizationSettings";
import { VerificationCard } from "../../../../../components/VerificationCard";
import { useT } from "../../../../../components/I18n";

export default function OrganizationVerificationPage() {
  const t = useT();
  const { organization, path, call, run } = useOrganizationSettings();
  return (
    <VerificationCard
      about="Cuéntanos sobre tu organización"
      status={organization.approvalStatus}
      requestedAt={organization.verificationRequestedAt}
      decisionNote={organization.decisionNote}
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
