"use client";

import type { MessageContact } from "@messages/shared-types";
import { useEffect, useState } from "react";
import { vCard } from "./ContactDialog";
import { UserIcon } from "./Icons";
import { useT } from "./I18n";

/** A shared contact: who it is, how to reach them, and a vCard to keep them. */
export function ContactCard({ contact }: { contact: MessageContact }) {
  const t = useT();
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    const url = URL.createObjectURL(new Blob([vCard(contact)], { type: "text/vcard" }));
    setHref(url);
    return () => URL.revokeObjectURL(url);
  }, [contact]);
  return (
    <div className="tarjeta-contacto">
      <UserIcon />
      <span>
        <strong>{contact.name}</strong>
        {contact.phones.map((phone) => (
          <a key={phone} href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
            {phone}
          </a>
        ))}
        {contact.emails.map((email) => (
          <a key={email} href={`mailto:${email}`}>
            {email}
          </a>
        ))}
        {href && (
          <a className="link-btn" href={href} download={`${contact.name.replace(/[\\/:*?"<>|]/g, "")}.vcf`}>
            {t("Guardar contacto")}
          </a>
        )}
      </span>
    </div>
  );
}
