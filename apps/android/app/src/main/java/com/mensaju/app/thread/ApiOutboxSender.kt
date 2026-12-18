package com.mensaju.app.thread

import android.content.Context
import com.mensaju.app.data.Api
import com.mensaju.app.data.Message
import com.mensaju.app.data.SendMessageRequest
import com.mensaju.app.data.send
import com.mensaju.app.media.MediaUploader

/**
 * What [Outbox] sends with: the files go up first (presign + PUT, kept in `uploaded` for a retry), then
 * `POST /messages` with the message's `clientId`. `apiFor(own)` is the session it goes with.
 */
class ApiOutboxSender(private val context: Context, private val apiFor: (own: Boolean) -> Api) : OutboxSender {
    override suspend fun send(key: OutboxKey, item: Pending, update: ((Pending) -> Pending) -> Unit): Message {
        val api = apiFor(key.own)
        val uploader = MediaUploader(context, api)
        val attachments = item.uploaded.toMutableList()
        val total = item.media.size.coerceAtLeast(1)
        for (media in item.media.drop(attachments.size)) {
            val done = attachments.size
            val prepared = uploader.prepare(media.uri, media.type, media.fileName, item.voice)
            val attachment = uploader.upload(prepared, key.conversationId) { fraction ->
                update { it.copy(progress = (done + fraction) / total) }
            }
            attachments.add(attachment)
            val uploaded = attachments.toList()
            update { it.copy(uploaded = uploaded, progress = (done + 1f) / total) }
        }
        return api.send(
            SendMessageRequest(
                conversationId = key.conversationId,
                text = item.text,
                attachments = attachments.ifEmpty { null },
                viewOnce = if (item.viewOnce) true else null,
                replyToId = item.replyTo?.id,
                stickerId = if (item.klipy == null) item.sticker?.id else null,
                klipy = item.klipy,
                location = item.location,
                contact = item.contact,
                clientId = item.clientId,
            ),
        )
    }
}
