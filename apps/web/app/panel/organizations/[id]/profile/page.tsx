"use client";

import type { Language } from "@messages/shared-types";
import { useState } from "react";
import { SearchSelect } from "../../../../../components/SearchSelect";
import { LANGUAGE_OPTIONS } from "../../../../../lib/i18n";
import { PhotoField } from "../../../../../components/PhotoField";
import { useOrganizationSettings } from "../../../../../components/settings/OrganizationSettings";
import { NameReviewNotice } from "../../../../../components/settings/NameReviewNotice";
import { uploadAvatar } from "../../../../../lib/upload";
import { useT } from "../../../../../components/I18n";
import { filledWebsites, WebsitesField } from "../../../../../components/settings/WebsitesField";

export default function OrganizationProfilePage() {
  const t = useT();
  const { organization, path, call, run, getToken } = useOrganizationSettings();
  const [name, setName] = useState(organization.name);
  const [description, setDescription] = useState(organization.description ?? "");
  const [websites, setWebsites] = useState(organization.websites);
  const [inDirectory, setInDirectory] = useState(organization.inDirectory);
  const [language, setLanguage] = useState(organization.language ?? null);

  return (
    <section>
      <h2>{t("Perfil de la organización")}</h2>
      <NameReviewNotice review={organization.nameReview} />
      <div className="perfil">
        <PhotoField
          name={organization.name}
          url={organization.avatarUrl}
          hint={t("Hasta 5 MB. También la usan las cuentas que no tengan foto propia.")}
          onUpload={(file) =>
            run(async () => {
              const avatarKey = await uploadAvatar(file, path, await getToken());
              await call(path, "PATCH", { avatarKey });
            }, t("Foto actualizada."))
          }
          onRemove={() => run(() => call(path, "PATCH", { avatarKey: null }), t("Foto quitada."))}
        />
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              () =>
                call(path, "PATCH", {
                  name,
                  description,
                  language,
                  inDirectory,
                  websites: filledWebsites(websites),
                }),
              t("Perfil guardado."),
            );
          }}
        >
          <label className="field">
            <span>{t("Nombre")}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} />
            {organization.approvalStatus === "approved" && name.trim() !== organization.name && (
              <small>
                {t(
                  "Al cambiar el nombre, la organización vuelve a revisión: pierde la verificación hasta que el equipo de Mensaju apruebe el nombre nuevo.",
                )}
              </small>
            )}
          </label>
          <label className="field">
            <span>{t("Descripción")}</span>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <SearchSelect
            label={t("Idioma")}
            placeholder={t("El del navegador")}
            hint={t(
              "La aplicación sale en este idioma a tu equipo, y lo hablan las cuentas que no elijan otro.",
            )}
            options={LANGUAGE_OPTIONS}
            value={language}
            onChange={(next) => setLanguage(next as Language | null)}
          />
          <WebsitesField value={websites} onChange={setWebsites} />
          <label className="opcion">
            <input type="checkbox" checked={inDirectory} onChange={(e) => setInDirectory(e.target.checked)} />
            <span>
              {t("Mostrar la organización en el directorio")}
              <small className="muted">
                {" "}
                {t("Cualquiera puede buscar y escribir a las verificadas. Si no apareces, tu enlace sigue funcionando.")}
              </small>
            </span>
          </label>
          <div>
            <button className="btn primary" disabled={!name.trim()}>
              {t("Guardar perfil")}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
