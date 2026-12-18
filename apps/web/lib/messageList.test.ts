import type { ListMessagesResponse, Message } from "@messages/shared-types";
import { describe, expect, it } from "vitest";
import { EMPTY_LIST, withLatest, withMessage, withOlder, withStatuses, withUpdated, type MessageList } from "./messageList";

const msg = (id: string, extra: Partial<Message> = {}): Message =>
  ({
    id,
    conversationId: "c1",
    senderType: "agent",
    text: `text ${id}`,
    attachments: [],
    status: "sent",
    createdAt: "2026-01-01T00:00:00.000Z",
    ...extra,
  }) as Message;
const page = (ids: string[], nextCursor?: string): ListMessagesResponse =>
  ({ messages: ids.map((id) => msg(id)), nextCursor }) as ListMessagesResponse;
const ids = (list: MessageList) => list.messages.map((m) => m.id);

describe("messageList", () => {
  it("keeps messages oldest first whatever order they arrive in", () => {
    let list = withLatest(EMPTY_LIST, page(["b", "d"]));
    list = withMessage(list, msg("e"));
    list = withMessage(list, msg("c"));
    list = withOlder(list, page(["a"]));
    expect(ids(list)).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("does not add a message twice", () => {
    const list = withMessage(withLatest(EMPTY_LIST, page(["a"])), msg("a"));
    expect(ids(list)).toEqual(["a"]);
  });

  it("never moves a status backwards", () => {
    let list = withLatest(EMPTY_LIST, page(["a"]));
    list = withStatuses(list, ["a"], "read", { readAt: "2026-01-01T00:01:00.000Z" });
    list = withStatuses(list, ["a"], "delivered", { deliveredAt: "2026-01-01T00:02:00.000Z" });
    expect(list.messages[0]).toMatchObject({ status: "read", readAt: "2026-01-01T00:01:00.000Z" });
    // An older page that still says "sent" does not undo it either.
    list = withLatest(list, page(["a"]));
    expect(list.messages[0]!.status).toBe("read");
  });

  it("lets go of what is on screen when the newest page does not reach it", () => {
    const shown = withLatest(EMPTY_LIST, page(["a", "b"]));
    // Many messages later, the newest page starts after what was shown and has more behind it.
    const list = withLatest(shown, page(["x", "y"], "cursor-x"));
    expect(ids(list)).toEqual(["x", "y"]);
    expect(list.olderCursor).toBe("cursor-x");
  });

  it("merges the newest page when it connects with what is shown", () => {
    const shown = withLatest(EMPTY_LIST, page(["a", "b"]));
    const list = withLatest(shown, page(["b", "c"], "cursor-b"));
    expect(ids(list)).toEqual(["a", "b", "c"]);
  });

  it("keeps the known download links when an edit arrives without them", () => {
    const attachment = { s3Key: "k1", type: "image", mimeType: "image/png", sizeBytes: 1 };
    let list = withLatest(EMPTY_LIST, {
      messages: [msg("a", { attachments: [{ ...attachment, url: "https://s3/k1" }] as Message["attachments"] })],
    } as ListMessagesResponse);
    list = withUpdated(list, msg("a", { text: "edited", attachments: [attachment] as Message["attachments"] }));
    expect(list.messages[0]).toMatchObject({ text: "edited", attachments: [{ s3Key: "k1", url: "https://s3/k1" }] });
  });

  it("replaces the quote of a deleted message", () => {
    let list = withLatest(EMPTY_LIST, page(["a"]));
    list = withMessage(list, msg("b", { replyTo: { messageId: "a", senderType: "agent", preview: "text a" } }));
    list = withUpdated(list, msg("a", { text: undefined, deletedAt: "2026-01-01T00:05:00.000Z" }));
    expect(list.messages[1]!.replyTo!.preview).not.toBe("text a");
  });
});
