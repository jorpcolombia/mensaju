"use client";

import { useAuth } from "@clerk/nextjs";
import type { Conversation, GetConversationResponse, UpdateConversationPreferencesRequest } from "@messages/shared-types";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CustomerName } from "../../../components/CustomerName";
import { useInbox } from "../../../components/StaffInbox";
import { TeamRequestNotice } from "../../../components/RequestBanner";
import { Thread } from "../../../components/Thread";
import { ThreadHeader } from "../../../components/ThreadHeader";
import { apiFetch } from "../../../lib/api";
import { customerLabel } from "../../../lib/labels";
import { useMe } from "../../../lib/me";
import { fillQuickReply, useAllLabels, useQuickReplies } from "../../../lib/teamTools";
import { ConversationLabels } from "../../../components/ConversationLabels";
import { useT } from "../../../components/I18n";

export default function ConversationThreadPage() {
  const t = useT();
  const { id: conversationId } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const router = useRouter();
  const { me } = useMe();
  const { refresh, conversations } = useInbox();
  // Not taken from the inbox: a search or another account's filter may leave this thread out of it.
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [searching, setSearching] = useState(false);
  const [info, setInfo] = useState(false);

  async function load() {
    const { conversation } = await apiFetch<GetConversationResponse>(
      `/conversations/${conversationId}`,
      await getToken(),
    );
    setConversation(conversation);
  }
  useEffect(() => {
    setSearching(false);
    setInfo(false);
    // The thread below reports its own loading errors; without this the header stays generic.
    load().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const loaded = conversation?.id === conversationId ? conversation : null;
  // The inbox row hears at once when the customer accepts or blocks, and fills the header until this loads.
  const listed = conversations.find((c) => c.id === conversationId);
  const current = loaded && listed
    ? { ...loaded, requestPending: listed.requestPending, blocked: listed.blocked }
    : (loaded ?? listed ?? null);
  const sendable = me?.accounts.filter((a) => a.permissions.includes("messages:send")).map((a) => a.id) ?? [];
  const canName = current && sendable.includes(current.accountId);
  const labels = useAllLabels(() => getToken());
  const savedReplies = useQuickReplies(canName ? current.accountId : undefined, () => getToken());
  const quickReplies = savedReplies.map((r) => ({
    shortcut: r.shortcut,
    text: fillQuickReply(r.text, { customer: current?.customerName ?? current?.customerProfileName, account: current?.accountName }),
  }));
  const manages = me?.accounts.find((a) => a.id === current?.accountId)?.canManage ?? false;

  return (
    <>
      <ThreadHeader
        conversationId={conversationId}
        backHref="/conversations"
        searching={searching}
        onSearch={() => setSearching(!searching)}
        onInfo={() => setInfo(true)}
        lastSeenAt={current?.customerLastSeenAt}
        {...(current ? customerLabel(t, current) : { title: t("Conversación") })}
        subtitle={current?.accountName ? t("Respondes como {0}", current.accountName) : undefined}
      >
        {canName && (
          <ConversationLabels
            conversation={current}
            labels={labels}
            canManage={manages}
            onSaved={async () => {
              await Promise.all([load(), refresh()]);
            }}
          />
        )}
        {canName && (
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
        peerName={current ? customerLabel(t, current).title : t("Cliente")}
        sendableAccounts={sendable}
        searching={searching}
        onSearchEnd={() => setSearching(false)}
        infoOpen={info}
        onInfoClose={() => setInfo(false)}
        canWrite={!current?.blocked}
        quickReplies={quickReplies}
        banner={current && <TeamRequestNotice conversation={current} />}
        markedFrom={listed?.unreadFromMessageId ?? loaded?.unreadFromMessageId}
        onMarkUnread={async (unreadFromMessageId) => {
          const change: UpdateConversationPreferencesRequest = { unreadFromMessageId };
          await apiFetch(`/conversations/${conversationId}/preferences`, await getToken(), {
            method: "PUT",
            body: JSON.stringify(change),
          });
          await refresh().catch(() => {});
          router.push("/conversations");
        }}
      />
    </>
  );
}
