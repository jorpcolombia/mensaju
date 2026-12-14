"use client";

import type { Conversation, GetConversationResponse } from "@messages/shared-types";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useCustomerInbox } from "../../../../components/CustomerInbox";
import { Thread } from "../../../../components/Thread";
import { ThreadHeader } from "../../../../components/ThreadHeader";
import { apiFetch } from "../../../../lib/api";
import { useCustomerSession } from "../../../../lib/customerAuth";
import { useT } from "../../../../components/I18n";

export default function CustomerThreadPage() {
  const t = useT();
  const { id: conversationId } = useParams<{ id: string }>();
  const { getToken } = useCustomerSession();
  const { conversations, isVerified } = useCustomerInbox();
  // The list may leave it out, e.g. when it is archived.
  const [loaded, setLoaded] = useState<Conversation | null>(null);
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    setSearching(false);
    void (async () => {
      try {
        const { conversation } = await apiFetch<GetConversationResponse>(
          `/conversations/${conversationId}`,
          await getToken(),
        );
        setLoaded(conversation);
      } catch {
        // The thread below reports its own loading errors; without this the header stays generic.
      }
    })();
  }, [conversationId, getToken]);

  const conversation =
    conversations.find((c) => c.id === conversationId) ?? (loaded?.id === conversationId ? loaded : undefined);
  const verified = conversation ? isVerified(conversation.accountId) : false;

  return (
    <>
      <ThreadHeader
        conversationId={conversationId}
        backHref="/c/conversations"
        title={conversation?.accountName ?? t("Conversación")}
        avatarUrl={conversation?.accountAvatarUrl}
        verified={verified}
        subtitle={verified ? t("Verificada") : undefined}
        searching={searching}
        onSearch={() => setSearching(!searching)}
      />
      <Thread
        key={conversationId}
        conversationId={conversationId}
        getToken={getToken}
        viewer="customer"
        peerName={conversation?.accountName ?? t("Organización")}
        searching={searching}
        onSearchEnd={() => setSearching(false)}
      />
    </>
  );
}
