"use client";

import { SignInButton } from "@clerk/nextjs";

/** Opens the staff sign-in (and sign-up) dialog. Without `redirectUrl` the person stays on the same page. */
export function SignIn({
  label = "Entrar",
  className = "btn primary",
  redirectUrl,
}: {
  label?: string;
  className?: string;
  redirectUrl?: string;
}) {
  return (
    <SignInButton mode="modal" forceRedirectUrl={redirectUrl} signUpForceRedirectUrl={redirectUrl}>
      <button className={className}>{label}</button>
    </SignInButton>
  );
}
