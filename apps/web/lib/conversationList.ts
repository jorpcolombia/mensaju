import type { Conversation, ConversationChangedEvent, MessageSenderType } from "@messages/shared-types";

type NewMessageEvent = ConversationChangedEvent & Required<Pick<ConversationChangedEvent, "senderType" | "lastMessageAt">>;

/** New messages say who wrote them and when; other changes do not. */
export const isNewMessage = (event: ConversationChangedEvent): event is NewMessageEvent =>
  Boolean(event.senderType && event.lastMessageAt);

/** Puts a row where its date says, under the pinned ones, which keep their order. */
function place(list: Conversation[], row: Conversation): Conversation[] {
  const at = list.findIndex((c) => !c.pinned && (c.lastMessageAt ?? "") <= (row.lastMessageAt ?? ""));
  return at < 0 ? [...list, row] : [...list.slice(0, at), row, ...list.slice(at)];
}

/**
 * Shows a new message in its row, without asking the server for the list. `sorted` is false for the
 * results of a search and the archived ones, whose rows stay where they are.
 */
export function withNewMessage(
  list: Conversation[],
  event: NewMessageEvent,
  { viewer, reading, sorted }: { viewer: MessageSenderType; reading: boolean; sorted: boolean },
): Conversation[] {
  const current = list.find((c) => c.id === event.conversationId);
  // A list loaded after the message was sent already counts it.
  if (!current || (current.lastMessageAt ?? "") >= event.lastMessageAt) return list;
  const unread = event.senderType !== viewer && !reading;
  const row: Conversation = {
    ...current,
    lastMessageAt: event.lastMessageAt,
    lastMessagePreview: event.lastMessagePreview,
    lastMessage: { senderType: event.senderType, status: "sent" },
    unreadCount: (current.unreadCount ?? 0) + (unread ? 1 : 0),
  };
  if (!sorted || row.pinned) return list.map((c) => (c === current ? row : c));
  return place(list.filter((c) => c !== current), row);
}

/** Adds or replaces a conversation as the server has it. */
export function withConversation(list: Conversation[], row: Conversation, sorted: boolean): Conversation[] {
  const current = list.find((c) => c.id === row.id);
  // Another message arrived while this was on its way.
  if (current && (current.lastMessageAt ?? "") > (row.lastMessageAt ?? "")) return list;
  if (current && (!sorted || row.pinned || current.lastMessageAt === row.lastMessageAt)) {
    return list.map((c) => (c === current ? row : c));
  }
  return place(list.filter((c) => c !== current), row);
}

/** The list just loaded, keeping the rows that got a message while it was on its way. */
export function mergeLoaded(list: Conversation[], loaded: Conversation[]): Conversation[] {
  return loaded.map((row) => {
    const shown = list.find((c) => c.id === row.id);
    return shown && (shown.lastMessageAt ?? "") > (row.lastMessageAt ?? "")
      ? { ...shown, pinned: row.pinned, muted: row.muted, archived: row.archived, customerName: row.customerName, customerProfileName: row.customerProfileName, customerPhone: row.customerPhone, externalId: row.externalId }
      : row;
  });
}

/**
 * The next page, below what is shown. A row already there (it got a message and moved up while the
 * page was on its way, or the pages overlap) stays where it is instead of showing twice.
 */
export function withOlderPage(list: Conversation[], page: Conversation[]): Conversation[] {
  const shown = new Set(list.map((c) => c.id));
  return [...list, ...page.filter((c) => !shown.has(c.id))];
}

/** A row of the staff inbox: a conversation of one of their accounts, or one where they are the customer. */
export type InboxRow = { side: MessageSenderType; conversation: Conversation };

const newer = (a: Conversation, b: Conversation) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? "");

/**
 * Both lists in one, the pinned first. Each is loaded a page at a time, so while one has more pages,
 * the other's rows older than its last one wait for them, or they would show out of order.
 */
export function combineInboxes(
  agent: { list: Conversation[]; more: boolean },
  customer: { list: Conversation[]; more: boolean },
): InboxRow[] {
  const oldest = ({ list }: { list: Conversation[] }) =>
    list.filter((c) => !c.pinned).at(-1)?.lastMessageAt ?? "";
  const keep = (other: { list: Conversation[]; more: boolean }) => (c: Conversation) =>
    c.pinned || !other.more || (c.lastMessageAt ?? "") >= oldest(other);
  const rows = (side: MessageSenderType, list: Conversation[], other: typeof agent) =>
    list.filter(keep(other)).map((conversation) => ({ side, conversation }));
  const all = [...rows("agent", agent.list, customer), ...rows("customer", customer.list, agent)];
  const pinned = all.filter((r) => r.conversation.pinned);
  const rest = all.filter((r) => !r.conversation.pinned).sort((a, b) => newer(a.conversation, b.conversation));
  return [...pinned, ...rest];
}
