"use client";

import { useOrganizationSettings } from "../../../../../components/settings/OrganizationSettings";
import { PlanSection } from "../../../../../components/settings/PlanSection";

export default function OrganizationPlanPage() {
  const { path, call, fail } = useOrganizationSettings();
  return <PlanSection path={path} call={call} fail={fail} />;
}
