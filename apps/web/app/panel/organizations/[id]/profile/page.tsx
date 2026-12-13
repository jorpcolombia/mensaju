"use client";

import { useState } from "react";
import { PhotoField } from "../../../../../components/PhotoField";
import { useOrganizationSettings } from "../../../../../components/settings/OrganizationSettings";
import { uploadAvatar } from "../../../../../lib/upload";

export default function OrganizationProfilePage() {
  const { organization, path, call, run, getToken } = useOrganizationSettings();
  const [name, setName] = useState(organization.name);
  const [description, setDescription] = useState(organization.description ?? "");
  const [websiteUrl, setWebsiteUrl] = useState(organization.websiteUrl ?? "");

  return (
    <section>
      <h2>Perfil de la organización</h2>
      <div className="perfil">
        <PhotoField
          name={organization.name}
          url={organization.avatarUrl}
          hint="Hasta 5 MB. También la usan las cuentas que no tengan foto propia."
          onUpload={(file) =>
            run(
              async () => {
                const avatarKey = await uploadAvatar(file, path, await getToken());
                await call(path, "PATCH", { avatarKey });
              },
              "Foto actualizada.",
            )
          }
          onRemove={() =>
            run(() => call(path, "PATCH", { avatarKey: null }), "Foto quitada.")
          }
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
                  ...(websiteUrl.trim() ? { websiteUrl: websiteUrl.trim() } : {}),
                }),
              "Perfil guardado.",
            );
          }}
        >
          <label className="field">
            <span>Nombre</span>
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>Descripción</span>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <label className="field">
            <span>Sitio web</span>
            <input type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} />
            <small>Con https://, por ejemplo https://miempresa.com</small>
          </label>
          <div>
            <button className="btn primary" disabled={!name.trim()}>
              Guardar perfil
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
