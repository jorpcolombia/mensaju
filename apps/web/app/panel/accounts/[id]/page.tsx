"use client";

import { useState } from "react";
import { PhotoField } from "../../../../components/PhotoField";
import { useAccountSettings } from "../../../../components/settings/AccountSettings";
import { uploadAvatar } from "../../../../lib/upload";

export default function AccountProfilePage() {
  const { account, path, call, run, getToken } = useAccountSettings();
  const [name, setName] = useState(account.name);
  const [description, setDescription] = useState(account.description ?? "");

  return (
    <section>
      <h2>Perfil</h2>
      <p className="muted">Es lo que ven tus clientes cuando les escribes.</p>
      <div className="perfil">
        <PhotoField
          name={account.name}
          url={account.avatarUrl}
          inherited={account.avatarInherited}
          hint={account.avatarInherited ? "Usa la foto de la organización." : "Hasta 5 MB."}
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
            void run(() => call(path, "PATCH", { name, description }), "Perfil guardado.");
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
