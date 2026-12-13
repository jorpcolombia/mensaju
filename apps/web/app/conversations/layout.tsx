import { Show } from "@clerk/nextjs";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SignInGate } from "../../components/SignInGate";
import { StaffInbox } from "../../components/StaffInbox";

export const metadata: Metadata = { title: "Mensajes" };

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
