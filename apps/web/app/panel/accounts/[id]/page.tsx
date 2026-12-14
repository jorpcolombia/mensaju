"use client";

import { useUser } from "@clerk/nextjs";
import { useMemo, useState } from "react";
import { PhotoField } from "../../../../components/PhotoField";
import { SearchSelect } from "../../../../components/SearchSelect";
import { useAccountSettings } from "../../../../components/settings/AccountSettings";
import { syncProfile } from "../../../../lib/me";
import { countryOptions, likelyTimeZone, timeZoneOptions } from "../../../../lib/places";
import { assertPhoto, uploadAvatar } from "../../../../lib/upload";

export default function AccountProfilePage() {
  const { account, path, call, run, getToken } = useAccountSettings();
  const { user } = useUser();
  const personal = account.ownerType === "individual";
  const [name, setName] = useState(account.name);
  const [description, setDescription] = useState(account.description ?? "");
  const [country, setCountry] = useState(account.country ?? null);
  const [timeZone, setTimeZone] = useState(account.timeZone ?? null);
  const timeZones = useMemo(() => timeZoneOptions(country), [country]);

  // A personal account shows the photo of its owner's user, which lives in Clerk.
  async function savePhoto(file: File | null) {
    if (personal) {
      if (file) assertPhoto(file);
      await user!.setProfileImage({ file });
      await syncProfile(await getToken());
    } else {
      const avatarKey = file && (await uploadAvatar(file, path, await getToken()));
      await call(path, "PATCH", { avatarKey });
    }
  }

  return (
    <section>
      <h2>Perfil</h2>
      <p className="muted">Es lo que ven tus clientes cuando les escribes.</p>
      <div className="perfil">
        <PhotoField
          name={account.name}
          url={account.avatarUrl}
          inherited={account.avatarInherited}
          hint={
            personal
              ? "Es la misma foto de tu usuario. Hasta 5 MB."
              : account.avatarInherited
                ? "Usa la foto de la organización."
                : "Hasta 5 MB."
          }
          onUpload={(file) => run(() => savePhoto(file), "Foto actualizada.")}
          onRemove={() => run(() => savePhoto(null), "Foto quitada.")}
        />
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => call(path, "PATCH", { name, description, country, timeZone }), "Perfil guardado.");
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
          <SearchSelect
            label="País"
            placeholder="Escribe para buscar"
            hint="Tus clientes lo ven en tu enlace."
            options={countryOptions()}
            value={country}
            onChange={(next) => {
              if (next === country) return;
              setCountry(next);
              if (next) setTimeZone(likelyTimeZone(next));
            }}
          />
          <SearchSelect
            label="Zona horaria"
            placeholder="Busca por ciudad, país o GMT"
            hint="Si un cliente abre tu enlace desde otra zona, le decimos qué hora es allá."
            options={timeZones}
            value={timeZone}
            onChange={setTimeZone}
          />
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
