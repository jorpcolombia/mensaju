import { Show } from "@clerk/nextjs";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SignInGate } from "../../components/SignInGate";
import { StaffBar } from "../../components/StaffBar";
import { getT } from "../../lib/i18nServer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Cuentas"), robots: { index: false } };
}

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Show when="signed-out">
        <SignInGate
          title="Entra para administrar tus cuentas"
          text="Aquí creas organizaciones, invitas a tu equipo y pides la verificación."
        />
      </Show>
      <Show when="signed-in">
        <StaffBar />
        <div className="panel">{children}</div>
      </Show>
    </>
  );
}
