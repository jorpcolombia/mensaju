"use client";

import type { MessageContact } from "@messages/shared-types";
import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "./Icons";
import { useT } from "./I18n";

/** A vCard of the contact, to save it in the phone's contacts. */
export function vCard({ name, phones, emails }: MessageContact): string {
  const escape = (value: string) => value.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  return [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${escape(name)}`,
    ...phones.map((phone) => `TEL;TYPE=CELL:${escape(phone)}`),
    ...emails.map((email) => `EMAIL:${escape(email)}`),
    "END:VCARD",
  ].join("\r\n");
}

/** Shares a person's card: a name with a phone and an email. */
export function ContactDialog({ onSend, onClose }: { onSend: (contact: MessageContact) => void; onClose: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    ref.current!.showModal();
  }, []);

  const ready = name.trim() && (phone.trim().length >= 3 || /^\S+@\S+\.\S+$/.test(email.trim()));
  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="contacto-titulo" onClose={onClose}>
      <header>
        <h2 id="contacto-titulo">{t("Enviar contacto")}</h2>
        <button type="button" className="redondo" aria-label={t("Cerrar")} onClick={() => ref.current!.close()}>
          <CloseIcon />
        </button>
      </header>
      <form
        id="contacto-form"
        className="dialogo-cuerpo"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready) return;
          onSend({
            name: name.trim(),
            phones: phone.trim() ? [phone.trim()] : [],
            emails: email.trim() ? [email.trim()] : [],
          });
          ref.current!.close();
        }}
      >
        <label className="stack">
          <span>{t("Nombre")}</span>
          <input className="input" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="stack">
          <span>{t("Teléfono")}</span>
          <input className="input" type="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        <label className="stack">
          <span>{t("Correo (opcional)")}</span>
          <input className="input" type="email" maxLength={320} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      </form>
      <footer>
        <button type="button" className="btn" onClick={() => ref.current!.close()}>
          {t("Cancelar")}
        </button>
        <button form="contacto-form" className="btn primary" disabled={!ready}>
          {t("Enviar")}
        </button>
      </footer>
    </dialog>
  );
}
