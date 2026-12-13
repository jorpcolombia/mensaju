import type { ReactNode } from "react";
import { OrganizationSettings } from "../../../../components/settings/OrganizationSettings";

export default function OrganizationSettingsLayout({ children }: { children: ReactNode }) {
  return <OrganizationSettings>{children}</OrganizationSettings>;
}
