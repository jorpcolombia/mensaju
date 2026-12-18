import type { Conversation, ConversationChangedEvent } from "@messages/shared-types";
import { describe, expect, it } from "vitest";
import {
  combineInboxes,
  isNewMessage,
  mergeLoaded,
  withConversation,
  withNewMessage,
  withOlderPage,
} from "./conversationList";

const row = (id: string, lastMessageAt: string, extra: Partial<Conversation> = {}): Conversation =>
  ({ id, accountId: "acc", lastMessageAt, unreadCount: 0, ...extra }) as Conversation;
const event = (conversationId: string, lastMessageAt: string, senderType: "agent" | "customer") => {
  const e = { conversationId, lastMessageAt, senderType, lastMessagePreview: "hi" } as ConversationChangedEvent;
  if (!isNewMessage(e)) throw new Error("not a new message");
  return e;
};
const ids = (list: Conversation[]) => list.map((c) => c.id);

describe("conversationList", () => {
  const list = [row("pinned", "2026-01-01", { pinned: true }), row("b", "2026-01-03"), row("a", "2026-01-02")];

  it("moves a row with a new message to the top, under the pinned ones", () => {
    const next = withNewMessage(list, event("a", "2026-01-04", "customer"), {
      viewer: "agent",
      reading: false,
      sorted: true,
    });
    expect(ids(next)).toEqual(["pinned", "a", "b"]);
    expect(next.find((c) => c.id === "a")).toMatchObject({ unreadCount: 1, lastMessagePreview: "hi" });
  });

  it("counts as unread only what others wrote while not reading", () => {
    const opts = { viewer: "agent" as const, sorted: true };
    const own = withNewMessage(list, event("a", "2026-01-04", "agent"), { ...opts, reading: false });
    const reading = withNewMessage(list, event("a", "2026-01-04", "customer"), { ...opts, reading: true });
    expect(own.find((c) => c.id === "a")!.unreadCount).toBe(0);
    expect(reading.find((c) => c.id === "a")!.unreadCount).toBe(0);
  });

  it("ignores a message the loaded list already counts", () => {
    const next = withNewMessage(list, event("b", "2026-01-03", "customer"), {
      viewer: "agent",
      reading: false,
      sorted: true,
    });
    expect(next).toBe(list);
  });

  it("leaves rows in place in a list that is not sorted by date", () => {
    const next = withNewMessage(list, event("a", "2026-01-04", "customer"), {
      viewer: "agent",
      reading: false,
      sorted: false,
    });
    expect(ids(next)).toEqual(["pinned", "b", "a"]);
  });

  it("does not replace a row with an older copy from the server", () => {
    const shown = [row("a", "2026-01-05")];
    expect(withConversation(shown, row("a", "2026-01-02"), true)).toBe(shown);
  });

  it("keeps a row that got a message while the list was loading", () => {
    const shown = [row("a", "2026-01-05", { unreadCount: 3 })];
    const loaded = mergeLoaded(shown, [row("a", "2026-01-02", { pinned: true })]);
    expect(loaded[0]).toMatchObject({ lastMessageAt: "2026-01-05", unreadCount: 3, pinned: true });
  });

  it("combines both inboxes by date, pinned first, holding rows older than the other's next page", () => {
    const rows = combineInboxes(
      { list: [row("a1", "2026-01-05"), row("a2", "2026-01-03")], more: true },
      { list: [row("c0", "2026-01-01", { pinned: true }), row("c1", "2026-01-04"), row("c2", "2026-01-01")], more: false },
    );
    expect(rows.map((r) => `${r.side}:${r.conversation.id}`)).toEqual([
      "customer:c0",
      "agent:a1",
      "customer:c1",
      "agent:a2",
    ]);
  });

  it("adds the next page below without repeating a row already shown", () => {
    const shown = [row("a", "2026-01-09"), row("b", "2026-01-05")];
    const next = withOlderPage(shown, [row("b", "2026-01-05"), row("c", "2026-01-04")]);
    expect(ids(next)).toEqual(["a", "b", "c"]);
  });
});
