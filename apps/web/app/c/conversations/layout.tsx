import type { ReactNode } from "react";
import { CustomerInbox } from "../../../components/CustomerInbox";

export default function CustomerConversationsLayout({ children }: { children: ReactNode }) {
  return <CustomerInbox>{children}</CustomerInbox>;
}
