/** What was left half written in each conversation, until the page is closed. */
export const drafts = new Map<string, string>();

/** Leaves a text ready to send, unless the person was already writing something there. */
export function startDraft(conversationId: string, text: string): void {
  if (!drafts.get(conversationId)?.trim()) drafts.set(conversationId, text);
}
