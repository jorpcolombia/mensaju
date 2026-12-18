package com.mensaju.app.thread

import com.mensaju.app.data.Message

/**
 * The messages on screen with `incoming` merged in, as the web's `lib/messageList.ts`: merged by id, never
 * replaced (a page, a realtime event or a send's answer each bring some), oldest first. A copy that came
 * without download links (realtime) keeps the links the list already had.
 */
fun mergeMessages(current: List<Message>, incoming: List<Message>): List<Message> {
    if (incoming.isEmpty()) return current
    val byId = current.associateByTo(LinkedHashMap()) { it.id }
    for (message in incoming) {
        val old = byId[message.id]
        byId[message.id] = if (old != null && message.attachments.any { it.url == null }) {
            message.copy(
                attachments = message.attachments.map { a ->
                    a.copy(url = a.url ?: old.attachments.firstOrNull { it.s3Key == a.s3Key }?.url)
                },
            )
        } else {
            message
        }
    }
    return byId.values.sortedWith(compareBy<Message> { it.createdAt }.thenBy { it.id })
}
