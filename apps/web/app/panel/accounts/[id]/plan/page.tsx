"use client";

import Link from "next/link";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { PlanSection } from "../../../../../components/settings/PlanSection";
import { useT } from "../../../../../components/I18n";

export default function AccountPlanPage() {
  const t = useT();
  const { account, path, call, fail } = useAccountSettings();
  if (account.ownerType === "organization") {
    return (
      <section>
        <h2>{t("Plan")}</h2>
        <p>{t("Las cuentas comparten el plan de su organización.")}</p>
        <p>
          <Link href={`/panel/organizations/${account.organizationId}/plan`}>
            {t("Ver el plan de la organización")}
          </Link>
        </p>
      </section>
    );
  }
  return <PlanSection path={path} call={call} fail={fail} />;
}
