import { Show } from "@clerk/nextjs";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminNav } from "../../components/AdminNav";
import { SignInGate } from "../../components/SignInGate";
import { StaffBar } from "../../components/StaffBar";
import { getT } from "../../lib/i18nServer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Revisión") };
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Show when="signed-out">
        <SignInGate
          title="Revisión de organizaciones"
          text="Solo para el equipo que verifica organizaciones y cuentas."
        />
      </Show>
      <Show when="signed-in">
        <StaffBar admin />
        <div className="panel">
          <AdminNav />
          {children}
        </div>
      </Show>
    </>
  );
}
