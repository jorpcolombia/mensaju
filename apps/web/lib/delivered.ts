import type { Conversation, MarkDeliveredRequest } from "@messages/shared-types";
import { apiFetch } from "./api";

/** Last message reported per conversation, so each one is reported once. */
const reported = new Map<string, string>();

/**
 * Tells the senders that their messages reached this device, although nobody has opened them.
 * The thread on screen (`openId`) is left out: it reports them as read.
 */
export async function reportDelivered(conversations: Conversation[], openId: string | undefined, token: string | null): Promise<void> {
  const fresh = conversations.filter(
    (c) =>
      c.unreadCount &&
      c.lastMessageAt &&
      reported.get(c.id) !== c.lastMessageAt &&
      !(c.id === openId && document.visibilityState === "visible"),
  );
  if (!fresh.length) return;
  fresh.forEach((c) => reported.set(c.id, c.lastMessageAt!));
  const body: MarkDeliveredRequest = { conversationIds: fresh.map((c) => c.id) };
  try {
    await apiFetch("/conversations/delivered", token, { method: "POST", body: JSON.stringify(body) });
  } catch {
    // Best effort: the next time the inbox loads tries again.
    fresh.forEach((c) => reported.delete(c.id));
  }
}
