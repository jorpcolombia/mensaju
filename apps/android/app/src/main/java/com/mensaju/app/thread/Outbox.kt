package com.mensaju.app.thread

import android.net.Uri
import com.mensaju.app.data.Attachment
import com.mensaju.app.data.KlipyPick
import com.mensaju.app.data.Message
import com.mensaju.app.data.MessageContact
import com.mensaju.app.data.MessageLocation
import com.mensaju.app.data.Sticker
import com.mensaju.app.media.VoiceInfo
import java.time.Instant
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** A photo, video or document chosen to send, shown in the tray above the composer. */
data class StagedMedia(val uri: Uri, val type: String, val fileName: String? = null)

/** A message on its way out: shown at once, sent in order, and kept to retry if it fails. */
data class Pending(
    val clientId: String,
    val text: String?,
    val media: List<StagedMedia>,
    val replyTo: Message?,
    val viewOnce: Boolean,
    /** What travels alone instead of text and files (`stickerId`, `location`, `contact`). */
    val sticker: Sticker? = null,
    /** A pick from KLIPY: sent as `klipy`, shown meanwhile as `sticker` (`Klipy.asSticker`). */
    val klipy: KlipyPick? = null,
    val location: MessageLocation? = null,
    val contact: MessageContact? = null,
    /** When the only file is a voice note: its length and waveform. */
    val voice: VoiceInfo? = null,
    val progress: Float = 0f,
    val failed: Boolean = false,
    val error: String? = null,
    /** Files already up, so a retry doesn't upload them again. */
    val uploaded: List<Attachment> = emptyList(),
    val createdAt: String = Instant.now().toString(),
)

/** Where a pending message goes: a conversation, and whether with the customer token of a member of a team (`own`). */
data class OutboxKey(val conversationId: String, val own: Boolean = false)

/** Sends one pending message: uploads what isn't up yet (telling it through `update`) and posts it. */
fun interface OutboxSender {
    suspend fun send(key: OutboxKey, item: Pending, update: ((Pending) -> Pending) -> Unit): Message
}

/**
 * The messages on their way out, for the whole app (owned by `AppContainer`), as the web's `lib/outbox.ts`:
 * one at a time per conversation in the order they were written, every send with its `clientId` (kept on a
 * retry, so the server never stores it twice). Leaving the conversation doesn't stop them; coming back shows
 * the ones still pending or failed.
 */
class Outbox(
    private val scope: CoroutineScope,
    private val sender: OutboxSender,
    /** The text shown on a failed message. */
    private val describe: (Throwable) -> String,
) {
    /** A message the server took, for the conversation on screen to show it at once. */
    data class Sent(val key: OutboxKey, val message: Message)

    private val state = MutableStateFlow<Map<OutboxKey, List<Pending>>>(emptyMap())
    private val queues = HashMap<OutboxKey, Channel<String>>()
    private val workers = HashMap<OutboxKey, Job>()
    private val sentFlow = MutableSharedFlow<Sent>(extraBufferCapacity = 64)
    val sent: SharedFlow<Sent> = sentFlow.asSharedFlow()

    fun pending(key: OutboxKey): Flow<List<Pending>> = state.map { it[key].orEmpty() }.distinctUntilChanged()

    fun current(key: OutboxKey): List<Pending> = state.value[key].orEmpty()

    fun enqueue(key: OutboxKey, item: Pending) {
        change(key) { it + item }
        queue(key).trySend(item.clientId)
    }

    /** Sends a failed one again, with the same `clientId` and the files it already uploaded. */
    fun retry(key: OutboxKey, clientId: String) {
        var found = false
        change(key) { list ->
            list.map { if (it.clientId == clientId && it.failed) it.copy(failed = false, error = null).also { found = true } else it }
        }
        if (found) queue(key).trySend(clientId)
    }

    /** Drops it: discarded by the person, or it already arrived (by realtime, before the answer to the send). */
    fun remove(key: OutboxKey, clientId: String) = change(key) { list -> list.filterNot { it.clientId == clientId } }

    /** Signing out: what the last person left pending never goes out. */
    fun clear() = synchronized(queues) {
        workers.values.forEach { it.cancel() }
        workers.clear()
        queues.values.forEach { it.close() }
        queues.clear()
        state.value = emptyMap()
    }

    private fun change(key: OutboxKey, block: (List<Pending>) -> List<Pending>) = state.update { all ->
        val next = block(all[key].orEmpty())
        if (next.isEmpty()) all - key else all + (key to next)
    }

    private fun update(key: OutboxKey, clientId: String, block: (Pending) -> Pending) =
        change(key) { list -> list.map { if (it.clientId == clientId) block(it) else it } }

    /** One worker per conversation, taking the sends in order. */
    private fun queue(key: OutboxKey): Channel<String> = synchronized(queues) {
        queues.getOrPut(key) {
            Channel<String>(Channel.UNLIMITED).also { channel ->
                workers[key] = scope.launch { for (clientId in channel) process(key, clientId) }
            }
        }
    }

    private suspend fun process(key: OutboxKey, clientId: String) {
        // Discarded, or already arrived, while it waited.
        val item = current(key).firstOrNull { it.clientId == clientId && !it.failed } ?: return
        try {
            val message = sender.send(key, item) { block -> update(key, clientId, block) }
            sentFlow.emit(Sent(key, message))
            remove(key, clientId)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            update(key, clientId) { it.copy(failed = true, error = describe(e)) }
        }
    }
}
