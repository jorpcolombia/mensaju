// Ably bills this account by active user, so it only accepts SDKs that declare their side:
// this one is "server"; the web app loads the device build (apps/web/lib/ably.ts).
import { createHttpClient, type PubSubHttpClient } from "@ably/pubsub-server";
import { required } from "../env.js";

let restClient: PubSubHttpClient | undefined;

function client(): PubSubHttpClient {
  if (!restClient) {
    restClient = createHttpClient({ key: required("ABLY_API_KEY") });
  }
  return restClient;
}

export function conversationChannelName(conversationId: string): string {
  return `conversation:${conversationId}`;
}

/** Where the team of a conversation hears of its notes: only staff tokens reach it. */
export function teamChannelName(conversationId: string): string {
  return `conversation:${conversationId}:team`;
}

export function accountNotificationsChannelName(accountId: string): string {
  return `account:${accountId}:notifications`;
}

export function customerNotificationsChannelName(customerId: string): string {
  return `customer:${customerId}:notifications`;
}

/** Where one side of a conversation hears about all of theirs, whatever they have open. */
export function notificationsChannelName(
  conversation: { accountId: unknown; customerId: unknown },
  side: "agent" | "customer",
): string {
  return side === "agent"
    ? accountNotificationsChannelName(String(conversation.accountId))
    : customerNotificationsChannelName(String(conversation.customerId));
}

export async function publish(channelName: string, eventName: string, data: unknown) {
  await client().channels.get(channelName).publish(eventName, data);
}

/** Issues a short-lived Ably token request that only reaches the channels in `capability`. */
export async function createAblyTokenRequest(params: {
  clientId: string;
  capability: Record<string, string[]>;
}) {
  return client().auth.createTokenRequest({
    clientId: params.clientId,
    capability: JSON.stringify(params.capability),
    ttl: 60 * 60 * 1000,
  });
}
