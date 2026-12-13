"use client";

import { useAuth } from "@clerk/nextjs";
import { useParams } from "next/navigation";
import { customerCode, customerLabel, useInbox } from "../../../components/StaffInbox";
import { Thread } from "../../../components/Thread";
import { ThreadHeader } from "../../../components/ThreadHeader";

export default function ConversationThreadPage() {
  const { id: conversationId } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const conversation = useInbox().find((c) => c.id === conversationId);

  return (
    <>
      <ThreadHeader
        backHref="/conversations"
        title={conversation ? customerLabel(conversation.customerId) : "Conversación"}
        avatarName={conversation && customerCode(conversation.customerId)}
        subtitle={conversation?.accountName ? `Respondes como ${conversation.accountName}` : undefined}
      />
      <Thread key={conversationId} conversationId={conversationId} getToken={() => getToken()} viewer="agent" />
    </>
  );
}
