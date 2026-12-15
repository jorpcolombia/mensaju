"use client";

import type { Conversation, GetConversationResponse } from "@messages/shared-types";
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { Thread } from "./Thread";
import { ThreadHeader } from "./ThreadHeader";
import { useT } from "./I18n";

/** A conversation where the person is the customer, in `/c` or in the staff inbox beside their accounts. */
export function CustomerThread({
  conversationId,
  getToken,
  backHref,
  conversations,
  isVerified,
}: {
  conversationId: string;
  getToken: () => Promise<string | null>;
  backHref: string;
  /** What the inbox has loaded, so the header shows at once. */
  conversations: Conversation[];
  isVerified: (accountId: string) => boolean;
}) {
  const t = useT();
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
        backHref={backHref}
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
