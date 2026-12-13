"use client";

import { useAuth } from "@clerk/nextjs";
import type { Conversation, GetConversationResponse } from "@messages/shared-types";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CustomerName } from "../../../components/CustomerName";
import { customerLabel, useInbox } from "../../../components/StaffInbox";
import { Thread } from "../../../components/Thread";
import { ThreadHeader } from "../../../components/ThreadHeader";
import { apiFetch } from "../../../lib/api";
import { useMe } from "../../../lib/me";

export default function ConversationThreadPage() {
  const { id: conversationId } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const { me } = useMe();
  const { refresh } = useInbox();
  // Not taken from the inbox: a search or another account's filter may leave this thread out of it.
  const [conversation, setConversation] = useState<Conversation | null>(null);

  async function load() {
    const { conversation } = await apiFetch<GetConversationResponse>(
      `/conversations/${conversationId}`,
      await getToken(),
    );
    setConversation(conversation);
  }
  useEffect(() => {
    // The thread below reports its own loading errors; without this the header stays generic.
    load().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const current = conversation?.id === conversationId ? conversation : null;
  const canName = me?.accounts.find((a) => a.id === current?.accountId)?.permissions.includes("messages:send");

  return (
    <>
      <ThreadHeader
        backHref="/conversations"
        {...(current ? customerLabel(current) : { title: "Conversación" })}
        subtitle={current?.accountName ? `Respondes como ${current.accountName}` : undefined}
      >
        {current && canName && (
          <CustomerName
            key={conversationId}
            conversation={current}
            onSaved={async () => {
              await Promise.all([load(), refresh()]);
            }}
          />
        )}
      </ThreadHeader>
      <Thread
        key={conversationId}
        conversationId={conversationId}
        getToken={() => getToken()}
        viewer="agent"
        peerName={current ? customerLabel(current).title : "Cliente"}
      />
    </>
  );
}
