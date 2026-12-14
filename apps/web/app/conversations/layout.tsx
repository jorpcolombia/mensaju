import { Show } from "@clerk/nextjs";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SignInGate } from "../../components/SignInGate";
import { StaffInbox } from "../../components/StaffInbox";
import { getT } from "../../lib/i18nServer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Mensajes") };
}

export default function ConversationsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Show when="signed-out">
        <SignInGate title="Entra para ver tus mensajes" text="Aquí respondes a los clientes de tus cuentas." />
      </Show>
      <Show when="signed-in">
        <StaffInbox>{children}</StaffInbox>
      </Show>
    </>
  );
}
