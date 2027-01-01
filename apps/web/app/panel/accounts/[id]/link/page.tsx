"use client";

import {
  accountLinkPath,
  isLinkName,
  LINK_NAME_MAX,
  LINK_NAME_MIN,
  linkQuery,
  MAX_UTM_LENGTH,
  splitLinkName,
  toLinkName,
  type LinkNameCheckResponse,
} from "@messages/shared-types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { NameReviewNotice } from "../../../../../components/settings/NameReviewNotice";
import { useT } from "../../../../../components/I18n";

export default function AccountLinkSettingsPage() {
  const t = useT();
  const { account, path, call, run } = useAccountSettings();
  // An organization's accounts choose only the channel, once it is verified: /m/<organization>/<channel>.
  const ofOrganization = account.ownerType === "organization";
  const verified = account.approvalStatus === "approved";
  const current = account.linkName ? splitLinkName(account.linkName) : undefined;
  const chosen = ofOrganization
    ? current?.organization
      ? current.channel
      : undefined
    : account.linkName;
  const editable = !ofOrganization || verified;
  const [linkName, setLinkName] = useState(chosen ?? toLinkName(account.name));
  // Typed by the person: until then, the free name the server suggests replaces the first guess.
  const [touched, setTouched] = useState(Boolean(chosen));
  const [check, setCheck] = useState<LinkNameCheckResponse | null>(null);
  const [text, setText] = useState("");
  const [utm, setUtm] = useState({ source: "", medium: "", campaign: "" });
  const [copied, setCopied] = useState(false);
  const wanted = linkName.trim();
  const prefix = check
    ? `/m/${check.prefix}`
    : ofOrganization
      ? `/m/${current?.organization ?? t("organizacion")}/`
      : "/m/";
  // Whether what is typed is free, and a free one built from it or from the account's name.
  const checked = check?.wanted === wanted ? check : null;

  useEffect(() => {
    if (!editable) return;
    let stale = false;
    const timer = setTimeout(
      () => {
        void call<LinkNameCheckResponse>(
          `${path}/link-name?wanted=${encodeURIComponent(wanted)}`,
        ).then(
          (result) => {
            if (stale) return;
            setCheck(result);
            if (!touched && result.suggestion !== wanted) setLinkName(result.suggestion);
          },
          () => {
            if (!stale) setCheck(null);
          },
        );
      },
      check ? 300 : 0,
    );
    return () => {
      stale = true;
      clearTimeout(timer);
    };
    // `call` is new on every render; what is asked only changes with the name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, editable, path]);
  const { origin, host } = window.location;
  const link = `${origin}${accountLinkPath(account)}${linkQuery({ text, utm })}`;

  function copy() {
    void navigator.clipboard?.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <>
      <section>
        <h2>{t("Enlace para escribirte")}</h2>
        <p>
          {t(
            "Quien lo abra llega directo a una conversación con {0}. Ponlo en tu sitio web o en tus redes.",
            account.name,
          )}
        </p>
        <div className="secreto">
          <code>{link}</code>
          <div className="row">
            <button className="btn primary" onClick={copy}>
              <span aria-live="polite">{copied ? t("Copiado") : t("Copiar enlace")}</span>
            </button>
            <a className="btn" href={link} target="_blank" rel="noopener noreferrer">
              {t("Abrir")}
            </a>
          </div>
        </div>
        <div className="stack">
          <label className="field">
            <span>{t("Mensaje ya escrito (opcional)")}</span>
            <textarea value={text} maxLength={500} onChange={(e) => setText(e.target.value)} />
            <small>
              {t(
                "Tu cliente lo encuentra listo para enviar y lo puede cambiar. Puedes hacer un enlace por producto.",
              )}
            </small>
          </label>
          <fieldset className="stack">
            <legend>{t("Campaña (opcional)")}</legend>
            <small>
              {t(
                "Marca de dónde llega cada cliente. Quedan guardadas con la conversación y las consultas por la API.",
              )}
            </small>
            {(
              [
                ["source", "utm_source", t("Origen, por ejemplo instagram")],
                ["medium", "utm_medium", t("Medio, por ejemplo anuncio")],
                ["campaign", "utm_campaign", t("Campaña, por ejemplo navidad")],
              ] as const
            ).map(([field, param, label]) => (
              <label className="field" key={field}>
                <span>
                  {label} <code>{param}</code>
                </span>
                <input
                  value={utm[field]}
                  maxLength={MAX_UTM_LENGTH}
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setUtm({ ...utm, [field]: e.target.value })}
                />
              </label>
            ))}
          </fieldset>
        </div>
      </section>
      {!editable ? (
        <section>
          <h2>{t("Nombre del enlace")}</h2>
          <p>
            {t(
              "Mientras la organización no esté verificada, el enlace es una secuencia al azar. Al verificarla pasa a ser {0}/m/<organización>/<canal>, y este sigue funcionando.",
              host,
            )}
          </p>
          <p>
            <Link
              className="btn"
              href={`/panel/organizations/${account.organizationId}/verification`}
            >
              {t("Verificar la organización")}
            </Link>
          </p>
        </section>
      ) : (
        <section>
          <h2>{t("Nombre del enlace")}</h2>
          {account.nameReview?.linkName && <NameReviewNotice review={account.nameReview} />}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => call(path, "PATCH", { linkName: wanted }), t("Enlace guardado."));
            }}
          >
            <label className="field">
              <span>
                {host}
                {prefix}
              </span>
              <input
                aria-label={t("Nombre del enlace")}
                value={linkName}
                maxLength={LINK_NAME_MAX}
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  setTouched(true);
                  setLinkName(e.target.value.toLowerCase());
                }}
              />
              <span aria-live="polite" className="nombre-enlace">
                {wanted !== chosen && checked?.available && (
                  <span className="libre">{t("Disponible.")}</span>
                )}
                {wanted !== chosen && checked && !checked.available && (
                  <>
                    <span className="ocupado">
                      {isLinkName(wanted) ? t("Ya está en uso.") : t("Ese nombre no sirve.")}
                    </span>{" "}
                    {checked.suggestion !== wanted && (
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => setLinkName(checked.suggestion)}
                      >
                        {t("Usar {0}", `${prefix}${checked.suggestion}`)}
                      </button>
                    )}
                  </>
                )}
              </span>
              <small>
                {t(
                  "De {0} a {1} letras sin tilde, números o guiones.",
                  LINK_NAME_MIN,
                  LINK_NAME_MAX,
                )}{" "}
                {chosen && t("Si lo cambias, el enlace anterior sigue funcionando.")}
              </small>
            </label>
            <div>
              <button
                className="btn primary"
                disabled={!isLinkName(wanted) || wanted === chosen || checked?.available === false}
              >
                {t("Guardar nombre")}
              </button>
            </div>
          </form>
        </section>
      )}
    </>
  );
}
