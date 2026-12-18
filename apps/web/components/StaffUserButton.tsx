"use client";

import { UserButton } from "@clerk/nextjs";
import { useT } from "./I18n";
import { SunIcon } from "./Icons";
import { ThemeOptions } from "./ThemeOptions";

/** Clerk's user menu, whose account window also holds the person's appearance. */
export function StaffUserButton() {
  const t = useT();
  return (
    <UserButton>
      <UserButton.UserProfilePage label={t("Apariencia")} url="appearance" labelIcon={<SunIcon />}>
        <div className="perfil-apariencia">
          <h1>{t("Apariencia")}</h1>
          <p className="muted">{t("Solo en este navegador.")}</p>
          <ThemeOptions />
        </div>
      </UserButton.UserProfilePage>
    </UserButton>
  );
}
