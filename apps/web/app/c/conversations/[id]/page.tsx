"use client";

import { useParams } from "next/navigation";
import { useCustomerInbox } from "../../../../components/CustomerInbox";
import { CustomerThread } from "../../../../components/CustomerThread";
import { useCustomerSession } from "../../../../lib/customerAuth";

export default function CustomerThreadPage() {
  const { id: conversationId } = useParams<{ id: string }>();
  const { getToken } = useCustomerSession();
  const { conversations, isVerified, refresh } = useCustomerInbox();
  return (
    <CustomerThread
      conversationId={conversationId}
      getToken={getToken}
      backHref="/c/conversations"
      conversations={conversations}
      isVerified={isVerified}
      onChange={() => void refresh().catch(() => {})}
    />
  );
}
