"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { CustomerThread } from "../../../../components/CustomerThread";
import { useT } from "../../../../components/I18n";
import { PHONE_HREF, useReceivedInbox } from "../../../../components/ReceivedInbox";

/** A conversation where the person is the customer, whichever way they entered. */
export default function ReceivedThreadPage() {
  const t = useT();
  const { id: conversationId } = useParams<{ id: string }>();
  const { status, conversations, getToken, isVerified, refresh } = useReceivedInbox();
  if (status === "loading") return <p className="hilo-vacio">{t("Cargando…")}</p>;
  if (status === "needsPhone") {
    return (
      <p className="hilo-vacio">
        {t.rich("Para abrir esta conversación, {0}.", <Link href={PHONE_HREF}>{t("confirma tu teléfono")}</Link>)}
      </p>
    );
  }
  if (status !== "ready") {
    return <p className="hilo-vacio">{t("No pudimos abrir la conversación. Inténtalo de nuevo.")}</p>;
  }
  return (
    <CustomerThread
      conversationId={conversationId}
      getToken={getToken}
      backHref="/conversations"
      conversations={conversations}
      isVerified={isVerified}
      onChange={refresh}
    />
  );
}
