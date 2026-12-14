"use client";

import { useState } from "react";
import { PhotoField } from "../../../../../components/PhotoField";
import { useOrganizationSettings } from "../../../../../components/settings/OrganizationSettings";
import { uploadAvatar } from "../../../../../lib/upload";
import { useT } from "../../../../../components/I18n";
import { filledWebsites, WebsitesField } from "../../../../../components/settings/WebsitesField";

export default function OrganizationProfilePage() {
  const t = useT();
  const { organization, path, call, run, getToken } = useOrganizationSettings();
  const [name, setName] = useState(organization.name);
  const [description, setDescription] = useState(organization.description ?? "");
  const [websites, setWebsites] = useState(organization.websites);

  return (
    <section>
      <h2>{t("Perfil de la organización")}</h2>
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
                  websites: filledWebsites(websites),
                }),
              t("Perfil guardado."),
            );
          }}
        >
          <label className="field">
            <span>{t("Nombre")}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>{t("Descripción")}</span>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <WebsitesField value={websites} onChange={setWebsites} />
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
