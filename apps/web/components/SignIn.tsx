"use client";

import { SignInButton } from "@clerk/nextjs";
import { useT } from "./I18n";

/** Opens the staff sign-in (and sign-up) dialog. Without `redirectUrl` the person stays on the same page. */
export function SignIn({
  label,
  className = "btn primary",
  redirectUrl,
}: {
  label?: string;
  className?: string;
  redirectUrl?: string;
}) {
  const t = useT();
  return (
    <SignInButton mode="modal" forceRedirectUrl={redirectUrl} signUpForceRedirectUrl={redirectUrl}>
      <button className={className}>{label ?? t("Entrar")}</button>
    </SignInButton>
  );
}
