"use client";

import { useParams } from "next/navigation";
import { CustomerThread } from "../../../../components/CustomerThread";
import { useT } from "../../../../components/I18n";
import { useInbox } from "../../../../components/StaffInbox";

/** A conversation where the signed-in person is the customer, opened from the staff inbox. */
export default function ReceivedThreadPage() {
  const t = useT();
  const { id: conversationId } = useParams<{ id: string }>();
  const { received, customerStatus, getCustomerToken, isVerified, refreshReceived } = useInbox();
  if (customerStatus === "loading") return <p className="hilo-vacio">{t("Cargando…")}</p>;
  if (customerStatus !== "ready") {
    return <p className="hilo-vacio">{t("No pudimos abrir la conversación. Inténtalo de nuevo.")}</p>;
  }
  return (
    <CustomerThread
      conversationId={conversationId}
      getToken={getCustomerToken}
      backHref="/conversations"
      conversations={received}
      isVerified={isVerified}
      onChange={() => void refreshReceived()}
    />
  );
}
