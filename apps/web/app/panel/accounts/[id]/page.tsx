"use client";

import { useUser } from "@clerk/nextjs";
import { LANGUAGES, type Language } from "@messages/shared-types";
import { useMemo, useState } from "react";
import { PhotoField } from "../../../../components/PhotoField";
import { SearchSelect } from "../../../../components/SearchSelect";
import { useAccountSettings } from "../../../../components/settings/AccountSettings";
import { syncProfile } from "../../../../lib/me";
import { countryOptions, likelyTimeZone, timeZoneOptions } from "../../../../lib/places";
import { assertPhoto, uploadAvatar } from "../../../../lib/upload";
import { useT } from "../../../../components/I18n";
import { filledWebsites, WebsitesField } from "../../../../components/settings/WebsitesField";
import { LANGUAGE_COUNTRIES, LANGUAGE_NAMES } from "../../../../lib/i18n";

const LANGUAGE_OPTIONS = LANGUAGES.map((value) => ({
  value,
  label: LANGUAGE_NAMES[value],
  flag: LANGUAGE_COUNTRIES[value],
}));

export default function AccountProfilePage() {
  const t = useT();
  const { account, path, call, run, getToken } = useAccountSettings();
  const { user } = useUser();
  const personal = account.ownerType === "individual";
  const [name, setName] = useState(account.name);
  const [description, setDescription] = useState(account.description ?? "");
  const [country, setCountry] = useState(account.country ?? null);
  const [timeZone, setTimeZone] = useState(account.timeZone ?? null);
  const [language, setLanguage] = useState(account.language ?? null);
  const [websites, setWebsites] = useState(account.websites);
  const countries = useMemo(() => countryOptions(t), [t]);
  const timeZones = useMemo(() => timeZoneOptions(t, country), [t, country]);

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
      <h2>{t("Perfil")}</h2>
      <p className="muted">{t("Es lo que ven tus clientes cuando les escribes.")}</p>
      <div className="perfil">
        <PhotoField
          name={account.name}
          url={account.avatarUrl}
          inherited={account.avatarInherited}
          hint={
            personal
              ? t("Es la misma foto de tu usuario. Hasta 5 MB.")
              : account.avatarInherited
                ? t("Usa la foto de la organización.")
                : t("Hasta 5 MB.")
          }
          onUpload={(file) => run(() => savePhoto(file), t("Foto actualizada."))}
          onRemove={() => run(() => savePhoto(null), t("Foto quitada."))}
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
                  country,
                  timeZone,
                  language,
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
          <SearchSelect
            label={t("País")}
            placeholder={t("Escribe para buscar")}
            hint={t("Tus clientes lo ven en tu enlace.")}
            options={countries}
            value={country}
            onChange={(next) => {
              if (next === country) return;
              setCountry(next);
              if (next) setTimeZone(likelyTimeZone(next));
            }}
          />
          <SearchSelect
            label={t("Zona horaria")}
            placeholder={t("Busca por ciudad, país o GMT")}
            hint={t("Si un cliente abre tu enlace desde otra zona, le decimos qué hora es allá.")}
            options={timeZones}
            value={timeZone}
            onChange={setTimeZone}
          />
          <SearchSelect
            label={t("Idioma")}
            placeholder={t("El de cada persona")}
            hint={t(
              "La aplicación sale en este idioma a quienes usan la cuenta, y tu enlace a tus clientes. Cada quien puede elegir otro.",
            )}
            options={LANGUAGE_OPTIONS}
            value={language}
            onChange={(next) => setLanguage(next as Language | null)}
          />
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
