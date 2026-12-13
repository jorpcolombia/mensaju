import type { ReactNode } from "react";
import { AccountSettings } from "../../../../components/settings/AccountSettings";

export default function AccountSettingsLayout({ children }: { children: ReactNode }) {
  return <AccountSettings>{children}</AccountSettings>;
}
