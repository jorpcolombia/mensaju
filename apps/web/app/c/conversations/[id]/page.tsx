"use client";

import { useParams } from "next/navigation";
import { useCustomerInbox } from "../../../../components/CustomerInbox";
import { Thread } from "../../../../components/Thread";
import { ThreadHeader } from "../../../../components/ThreadHeader";
import { useCustomerSession } from "../../../../lib/customerAuth";

export default function CustomerThreadPage() {
  const { id: conversationId } = useParams<{ id: string }>();
  const { getToken } = useCustomerSession();
  const { conversations, isVerified } = useCustomerInbox();
  const conversation = conversations.find((c) => c.id === conversationId);
  const verified = conversation ? isVerified(conversation.accountId) : false;

  return (
    <>
      <ThreadHeader
        backHref="/c/conversations"
        title={conversation?.accountName ?? "Conversación"}
        avatarUrl={conversation?.accountAvatarUrl}
        verified={verified}
        subtitle={verified ? "Verificada" : undefined}
      />
      <Thread
        key={conversationId}
        conversationId={conversationId}
        getToken={getToken}
        viewer="customer"
        peerName={conversation?.accountName ?? "Organización"}
      />
    </>
  );
}
