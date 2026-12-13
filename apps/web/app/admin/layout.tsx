import { SignedIn, SignedOut } from "@clerk/nextjs";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SignInGate } from "../../components/SignInGate";
import { StaffBar } from "../../components/StaffBar";

export const metadata: Metadata = { title: "Revisión" };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SignedOut>
        <SignInGate title="Revisión de organizaciones" text="Solo para el equipo que verifica organizaciones y cuentas." />
      </SignedOut>
      <SignedIn>
        <StaffBar admin />
        <div className="panel">{children}</div>
      </SignedIn>
    </>
  );
}
