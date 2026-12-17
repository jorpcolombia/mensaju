"use client";

import type { Conversation, GetConversationResponse, UpdateConversationPreferencesRequest } from "@messages/shared-types";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { AccountMenu, RequestBanner } from "./RequestBanner";
import { Thread } from "./Thread";
import { ThreadHeader } from "./ThreadHeader";
import { useT } from "./I18n";

/** A conversation where the person is the customer, opened in their inbox. */
export function CustomerThread({
  conversationId,
  getToken,
  backHref,
  conversations,
  isVerified,
  onChange,
}: {
  conversationId: string;
  getToken: () => Promise<string | null>;
  backHref: string;
  /** What the inbox has loaded, so the header shows at once. */
  conversations: Conversation[];
  isVerified: (accountId: string) => boolean;
  /** The person accepted, blocked or reported the account: the inbox should show it. */
  onChange?: () => void;
}) {
  const t = useT();
  const router = useRouter();
  // The list may leave it out, e.g. when it is archived.
  const [loaded, setLoaded] = useState<Conversation | null>(null);
  const [searching, setSearching] = useState(false);
  const [info, setInfo] = useState(false);
  const listed = conversations.find((c) => c.id === conversationId);
  useEffect(() => {
    setSearching(false);
    setInfo(false);
  }, [conversationId]);
  // Again when a message arrives: writing back accepts a request.
  useEffect(() => {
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
  }, [conversationId, getToken, listed?.lastMessageAt]);

  // What this page last heard from the server knows best whether it is a request or blocked.
  const fresh = loaded?.id === conversationId ? loaded : undefined;
  const conversation = listed ? { ...listed, requestPending: fresh?.requestPending ?? listed.requestPending, blocked: fresh ? fresh.blocked : listed.blocked } : fresh;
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
        onInfo={() => setInfo(true)}
      >
        {conversation && (
          <AccountMenu
            conversation={conversation}
            getToken={getToken}
            onChange={(changed) => {
              setLoaded(changed);
              onChange?.();
            }}
          />
        )}
      </ThreadHeader>
      <Thread
        key={conversationId}
        conversationId={conversationId}
        getToken={getToken}
        viewer="customer"
        peerName={conversation?.accountName ?? t("Organización")}
        searching={searching}
        onSearchEnd={() => setSearching(false)}
        infoOpen={info}
        onInfoClose={() => setInfo(false)}
        canWrite={!conversation?.blocked}
        markedFrom={conversation?.unreadFromMessageId}
        onMarkUnread={async (unreadFromMessageId) => {
          const change: UpdateConversationPreferencesRequest = { unreadFromMessageId };
          await apiFetch(`/conversations/${conversationId}/preferences`, await getToken(), {
            method: "PUT",
            body: JSON.stringify(change),
          });
          onChange?.();
          router.push(backHref);
        }}
        banner={
          conversation && (
            <RequestBanner
              conversation={conversation}
              getToken={getToken}
              onChange={(changed) => {
                setLoaded(changed);
                onChange?.();
              }}
            />
          )
        }
      />
    </>
  );
}
