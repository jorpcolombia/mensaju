import { Show } from "@clerk/nextjs";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CustomerInbox } from "../../components/CustomerInbox";
import { StaffInbox } from "../../components/StaffInbox";
import { getT } from "../../lib/i18nServer";

export async function generateMetadata(): Promise<Metadata> {
  // Behind a session: nothing here is for search engines.
  return { title: (await getT())("Mensajes"), robots: { index: false } };
}

/** Everyone's one inbox: a signed-in user's, or that of someone who entered with their phone alone (who else goes to `/login`). */
export default function ConversationsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Show when="signed-out">
        <CustomerInbox>{children}</CustomerInbox>
      </Show>
      <Show when="signed-in">
        <StaffInbox>{children}</StaffInbox>
      </Show>
    </>
  );
}
