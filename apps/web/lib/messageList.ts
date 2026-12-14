import { messagePreview, type ListMessagesResponse, type Message, type MessageStatus } from "@messages/shared-types";

const RANK: Record<MessageStatus, number> = { sent: 0, delivered: 1, read: 2 };

export interface MessageList {
  /** Oldest first. Ids grow with time, so they give the order. */
  messages: Message[];
  olderCursor?: string;
  loaded: boolean;
}
export const EMPTY_LIST: MessageList = { messages: [], loaded: false };

/** News can arrive out of order; a message that was read never goes back to delivered. */
function withStatus(m: Message, status: MessageStatus, times: Pick<Message, "deliveredAt" | "readAt"> = {}): Message {
  return RANK[status] > RANK[m.status] ? { ...m, ...times, status } : m;
}

function merge(known: Message[], incoming: Message[]): Message[] {
  const byId = new Map(known.map((m) => [m.id, m]));
  for (const m of incoming) {
    const old = byId.get(m.id);
    byId.set(m.id, old ? withStatus(m, old.status, old) : m);
  }
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** One message just stored, seen first by its sender's response or by the realtime channel. */
export function withMessage(list: MessageList, message: Message): MessageList {
  if (list.messages.some((m) => m.id === message.id)) return list;
  return { ...list, messages: merge(list.messages, [message]) };
}

/**
 * Brings in the newest page, at the start or after a lost connection. When so much was missed
 * that the page does not reach what is on screen, the older part is let go rather than shown
 * with a hole in the middle.
 */
export function withLatest(list: MessageList, page: ListMessagesResponse): MessageList {
  const ids = new Set(page.messages.map((m) => m.id));
  const connects = !page.nextCursor || list.messages.some((m) => ids.has(m.id));
  if (list.loaded && connects) return { ...list, messages: merge(list.messages, page.messages) };
  const newest = page.messages.at(-1)?.id ?? "";
  const since = list.messages.filter((m) => m.id > newest || ids.has(m.id));
  return { messages: merge(since, page.messages), olderCursor: page.nextCursor, loaded: true };
}

export function withOlder(list: MessageList, page: ListMessagesResponse): MessageList {
  return { ...list, messages: merge(page.messages, list.messages), olderCursor: page.nextCursor };
}

export function withChange(list: MessageList, id: string, change: Partial<Message>): MessageList {
  return { ...list, messages: list.messages.map((m) => (m.id === id ? { ...m, ...change } : m)) };
}

/** Its sender edited or deleted it. Realtime events carry no download links, so the known ones stay. */
export function withUpdated(list: MessageList, message: Message): MessageList {
  const preview = messagePreview(message);
  return {
    ...list,
    messages: list.messages.map((m) => {
      if (m.id === message.id) {
        const urls = new Map(m.attachments.map((a) => [a.s3Key, a.url]));
        const attachments = message.attachments.map((a) => ({ ...a, url: a.url ?? urls.get(a.s3Key) }));
        return withStatus({ ...message, attachments }, m.status, m);
      }
      // What was deleted can't live on in quotes of it.
      return message.deletedAt && m.replyTo?.messageId === message.id
        ? { ...m, replyTo: { ...m.replyTo, preview } }
        : m;
    }),
  };
}

export function withStatuses(
  list: MessageList,
  ids: string[],
  status: MessageStatus,
  times: Pick<Message, "deliveredAt" | "readAt">,
): MessageList {
  const changed = new Set(ids);
  return { ...list, messages: list.messages.map((m) => (changed.has(m.id) ? withStatus(m, status, times) : m)) };
}
