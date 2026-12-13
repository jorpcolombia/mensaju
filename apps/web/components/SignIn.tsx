"use client";

import { SignInButton } from "@clerk/nextjs";

/** Opens the staff sign-in (and sign-up) dialog. */
export function SignIn({ label = "Entrar", className = "btn primary" }: { label?: string; className?: string }) {
  return (
    <SignInButton mode="modal">
      <button className={className}>{label}</button>
    </SignInButton>
  );
}
