package com.mensaju.app.inbox

import com.mensaju.app.data.Conversation

/**
 * A row of the inbox: a conversation of one of their accounts (`own` false, they answer as the team), or
 * one where they are the customer (`own`), as `InboxRow` of apps/web/lib/conversationList.ts.
 */
data class InboxRow(val conversation: Conversation, val own: Boolean) {
    /** Unique in the list: the same conversation can be on both sides when they write to themselves. */
    val key: String get() = (if (own) "customer:" else "agent:") + conversation.id
}

/** One list of a side, a page at a time: `more` while it has pages left. */
data class InboxPart(val list: List<Conversation>, val more: Boolean)

private fun Conversation.date() = lastMessageAt ?: createdAt

/**
 * Both lists in one, the pinned first, as `combineInboxes` in the web. Each is loaded a page at a time, so
 * while one has more pages, the other's rows older than its last one wait for them, or they would show out
 * of order.
 */
fun combineInboxes(team: InboxPart, own: InboxPart): List<InboxRow> {
    fun oldest(part: InboxPart) = part.list.lastOrNull { !it.pinned }?.date().orEmpty()
    fun rows(part: InboxPart, other: InboxPart, isOwn: Boolean) = part.list
        .filter { it.pinned || !other.more || it.date().orEmpty() >= oldest(other) }
        .map { InboxRow(it, isOwn) }
    val all = rows(team, own, false) + rows(own, team, true)
    val pinned = all.filter { it.conversation.pinned }
    val rest = all.filter { !it.conversation.pinned }.sortedByDescending { it.conversation.date().orEmpty() }
    return pinned + rest
}
