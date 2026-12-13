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

export function accountNotificationsChannelName(accountId: string): string {
  return `account:${accountId}:notifications`;
}

export function customerNotificationsChannelName(customerId: string): string {
  return `customer:${customerId}:notifications`;
}

export async function publish(channelName: string, eventName: string, data: unknown) {
  await client().channels.get(channelName).publish(eventName, data);
}

/**
 * Issues a short-TTL Ably TokenRequest scoped to exactly the channels the
 * caller is authorized for (plan §4). Staff get the channels of the accounts
 * they may read; customers get only their own conversation channels.
 */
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
