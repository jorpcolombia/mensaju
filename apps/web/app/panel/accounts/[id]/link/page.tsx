"use client";

import { accountLinkPath, isLinkName, LINK_NAME_MAX, LINK_NAME_MIN, toLinkName } from "@messages/shared-types";
import { useState } from "react";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";

export default function AccountLinkSettingsPage() {
  const { account, path, call, run } = useAccountSettings();
  const [linkName, setLinkName] = useState(account.linkName ?? toLinkName(account.name));
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const wanted = linkName.trim();
  const { origin, host } = window.location;
  const link = `${origin}${accountLinkPath(account)}${text.trim() ? `?text=${encodeURIComponent(text.trim())}` : ""}`;

  function copy() {
    void navigator.clipboard?.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <>
      <section>
        <h2>Enlace para escribirte</h2>
        <p>Quien lo abra llega directo a una conversación con {account.name}. Ponlo en tu sitio web o en tus redes.</p>
        <div className="secreto">
          <code>{link}</code>
          <div className="row">
            <button className="btn primary" onClick={copy}>
              <span aria-live="polite">{copied ? "Copiado" : "Copiar enlace"}</span>
            </button>
            <a className="btn" href={link} target="_blank" rel="noopener noreferrer">
              Abrir
            </a>
          </div>
        </div>
        <div className="stack">
          <label className="field">
            <span>Mensaje ya escrito (opcional)</span>
            <textarea value={text} maxLength={500} onChange={(e) => setText(e.target.value)} />
            <small>Tu cliente lo encuentra listo para enviar y lo puede cambiar. Puedes hacer un enlace por producto.</small>
          </label>
        </div>
      </section>
      <section>
        <h2>Nombre del enlace</h2>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => call(path, "PATCH", { linkName: wanted }), "Enlace guardado.");
          }}
        >
          <label className="field">
            <span>{host}/m/</span>
            <input
              aria-label="Nombre del enlace"
              value={linkName}
              maxLength={LINK_NAME_MAX}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setLinkName(e.target.value.toLowerCase())}
            />
            <small>
              De {LINK_NAME_MIN} a {LINK_NAME_MAX} letras sin tilde, números o guiones.
              {account.linkName && " Si lo cambias, el enlace anterior deja de funcionar."}
            </small>
          </label>
          <div>
            <button className="btn primary" disabled={!isLinkName(wanted) || wanted === account.linkName}>
              Guardar nombre
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
