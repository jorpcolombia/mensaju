package com.mensaju.app.thread

import android.app.Application
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.viewModelScope
import com.mensaju.app.MensajuApp
import com.mensaju.app.data.Attachment
import com.mensaju.app.data.Conversation
import com.mensaju.app.data.ConversationIdEvent
import com.mensaju.app.data.InteractiveReply
import com.mensaju.app.data.Message
import com.mensaju.app.data.MessageContact
import com.mensaju.app.data.MessageLocation
import com.mensaju.app.data.KlipyConfigResponse
import com.mensaju.app.data.KlipyPick
import com.mensaju.app.data.Sticker
import com.mensaju.app.data.StickersResponse
import com.mensaju.app.data.SendMessageRequest
import com.mensaju.app.data.Session
import com.mensaju.app.data.acceptRequest
import com.mensaju.app.data.attachmentUrl
import com.mensaju.app.data.block
import com.mensaju.app.data.conversation
import com.mensaju.app.data.deleteForEveryone
import com.mensaju.app.data.edit
import com.mensaju.app.data.markRead
import com.mensaju.app.data.messages
import com.mensaju.app.data.openViewOnce
import com.mensaju.app.data.react
import com.mensaju.app.data.renameCustomer
import com.mensaju.app.data.send
import com.mensaju.app.data.klipyConfig
import com.mensaju.app.data.stickers
import com.mensaju.app.data.setPreferences
import com.mensaju.app.data.typing
import com.mensaju.app.data.unblock
import com.mensaju.app.data.vote
import com.mensaju.app.media.MediaUploader
import com.mensaju.app.media.PreparedMedia
import com.mensaju.app.media.VoiceInfo
import com.mensaju.app.media.VoiceRecorder
import com.mensaju.app.media.documentMimeType
import com.mensaju.app.realtime.Realtime
import com.mensaju.app.realtime.RealtimeEvent
import com.mensaju.app.ui.errorText
import java.time.Instant
import java.util.UUID
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.Serializable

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

@Serializable private data class ReactionEvent(val messageId: String, val reactions: Map<String, String> = emptyMap())
@Serializable private data class StatusEvent(val messageIds: List<String> = emptyList(), val readAt: String? = null, val deliveredAt: String? = null)
@Serializable private data class ExpiredEvent(val messageId: String)

/**
 * One conversation: its messages (merged, never replaced, as `lib/messageList.ts`), the outbox (as
 * `lib/outbox.ts`: one message at a time, every send with a `clientId` so a retry never duplicates),
 * realtime, presence and read receipts.
 */
class ThreadViewModel(application: Application, saved: SavedStateHandle) : AndroidViewModel(application) {
    private val container = (application as MensajuApp).container
    val conversationId: String = checkNotNull(saved["id"])
    private val teamSession = container.sessions.session.value == Session.Staff

    /**
     * On the team side, one where they are the customer: read and written with their customer token. The
     * inbox says which (`own`); a notification, by the ids the app saw as theirs.
     */
    private val own = teamSession &&
        (saved.get<String>("own")?.toBooleanStrictOrNull() ?: (conversationId in container.ownConversationIds))
    private val api = if (own) container.ownApi else container.api
    private val realtime = if (own) container.ownRealtime else container.realtime
    private val cache = if (own) container.ownConversations else container.conversations
    private val uploader = MediaUploader(application, api)
    val staff = teamSession && !own
    /** Which side this person writes as. */
    val mySide = if (staff) "agent" else "customer"

    var conversation by mutableStateOf(cache[conversationId]); private set
    val messages = mutableStateListOf<Message>()
    val pending = mutableStateListOf<Pending>()
    var hasOlder by mutableStateOf(false); private set
    var loading by mutableStateOf(true); private set
    var error by mutableStateOf<String?>(null)
    var peerOnline by mutableStateOf(false); private set
    var peerTyping by mutableStateOf<String?>(null); private set

    var draft by mutableStateOf("")
    val staged = mutableStateListOf<StagedMedia>()
    var viewOnce by mutableStateOf(false)
    var replyTo by mutableStateOf<Message?>(null)
    var editing by mutableStateOf<Message?>(null); private set

    /** Download links of files that came without one (by realtime) or whose link expired. */
    val urls = mutableStateMapOf<String, String>()

    private var olderCursor: String? = null
    private var listener: Realtime.ConversationListener? = null
    private val outbox = Mutex()
    private var visible = false
    private var lastTyping = 0L
    private var typingJob: Job? = null

    init {
        cache[conversationId]?.let { conversation = it }
        viewModelScope.launch { refreshConversation() }
        viewModelScope.launch { loadLatest(initial = true) }
        listener = runCatching {
            realtime.conversation(
                conversationId,
                onEvent = { event -> viewModelScope.launch { onEvent(event) } },
                onPeerOnline = { online -> viewModelScope.launch { peerOnline = online } },
                onReattached = { viewModelScope.launch { loadLatest() } },
            )
        }.getOrNull()
        viewModelScope.launch {
            realtime.inboxEvents.collect { event ->
                if (event.name != "typing") return@collect
                val typing = runCatching { api.json.decodeFromString<ConversationIdEvent>(event.data) }.getOrNull() ?: return@collect
                if (typing.conversationId != conversationId) return@collect
                peerTyping = typing.kind ?: "text"
                typingJob?.cancel()
                typingJob = viewModelScope.launch {
                    delay(6_000)
                    peerTyping = null
                }
            }
        }
        viewModelScope.launch {
            // Photos and videos shared from another app, sent to this conversation.
            container.sharedMedia.collect { uris ->
                if (uris.isEmpty()) return@collect
                container.sharedMedia.resetReplayCache()
                uris.forEach { addMedia(it) }
            }
        }
    }

    private suspend fun refreshConversation() {
        runCatching { api.conversation(conversationId) }.onSuccess {
            conversation = it
            cache[it.id] = it
        }
    }

    /** The newest page, merged with what is on screen. */
    private suspend fun loadLatest(initial: Boolean = false) {
        try {
            val page = api.messages(conversationId)
            merge(page.messages)
            if (initial) {
                olderCursor = page.nextCursor
                hasOlder = page.nextCursor != null
            }
            markReadIfVisible()
        } catch (e: Exception) {
            if (initial) error = errorText(getApplication(), e)
        } finally {
            loading = false
        }
    }

    fun loadOlder() {
        val cursor = olderCursor ?: return
        olderCursor = null
        viewModelScope.launch {
            runCatching { api.messages(conversationId, before = cursor) }
                .onSuccess { page ->
                    merge(page.messages)
                    olderCursor = page.nextCursor
                    hasOlder = page.nextCursor != null
                }
                .onFailure { olderCursor = cursor }
        }
    }

    private fun merge(incoming: List<Message>) {
        if (incoming.isEmpty()) return
        val byId = messages.associateBy { it.id }.toMutableMap()
        for (message in incoming) {
            val old = byId[message.id]
            // A copy from realtime has no download links; keep those the list gave.
            byId[message.id] = if (old != null && message.attachments.any { it.url == null }) {
                message.copy(attachments = message.attachments.map { a -> a.copy(url = a.url ?: old.attachments.firstOrNull { it.s3Key == a.s3Key }?.url) })
            } else {
                message
            }
            message.clientId?.let { id -> pending.removeAll { it.clientId == id } }
        }
        val sorted = byId.values.sortedWith(compareBy<Message> { it.createdAt }.thenBy { it.id })
        messages.clear()
        messages.addAll(sorted)
    }

    private fun replace(id: String, change: (Message) -> Message) {
        val index = messages.indexOfFirst { it.id == id }
        if (index >= 0) messages[index] = change(messages[index])
    }

    private fun onEvent(event: RealtimeEvent) {
        val json = api.json
        when (event.name) {
            "message.new", "message.updated", "message.status" -> {
                val message = runCatching { json.decodeFromString<Message>(event.data) }.getOrNull() ?: return
                if (event.name == "message.new" && message.senderType != mySide) peerTyping = null
                merge(listOf(message))
                if (event.name == "message.new") viewModelScope.launch { markReadIfVisible() }
            }
            "message.reaction" -> {
                val reaction = runCatching { json.decodeFromString<ReactionEvent>(event.data) }.getOrNull() ?: return
                replace(reaction.messageId) { it.copy(reactions = reaction.reactions) }
            }
            "messages.read", "messages.delivered" -> {
                val status = runCatching { json.decodeFromString<StatusEvent>(event.data) }.getOrNull() ?: return
                val next = if (event.name == "messages.read") "read" else "delivered"
                status.messageIds.forEach { id -> replace(id) { if (it.status == "read") it else it.copy(status = next) } }
            }
            "message.expired" -> {
                val expired = runCatching { json.decodeFromString<ExpiredEvent>(event.data) }.getOrNull() ?: return
                messages.removeAll { it.id == expired.messageId }
            }
            "conversation.disappearing" -> viewModelScope.launch { refreshConversation() }
        }
    }

    // ---- On screen or not ----

    fun setVisible(value: Boolean) {
        visible = value
        listener?.setPresent(value)
        container.notifier.openConversationId = if (value) conversationId else null
        if (value) {
            container.notifier.clear(conversationId)
            viewModelScope.launch { markReadIfVisible() }
        }
    }

    private suspend fun markReadIfVisible() {
        if (!visible) return
        // A message request stays unread until the customer accepts it (lib/messageRequests.ts).
        if (!staff && conversation?.requestPending == true) return
        if (messages.none { it.senderType != mySide && it.status != "read" }) return
        runCatching { api.markRead(conversationId) }.onSuccess {
            messages.indices.forEach { i ->
                val m = messages[i]
                if (m.senderType != mySide && m.status != "read") messages[i] = m.copy(status = "read")
            }
        }
    }

    // ---- Writing ----

    fun onDraftChange(text: String) {
        draft = text
        val now = System.currentTimeMillis()
        if (text.isNotBlank() && editing == null && now - lastTyping > 4_000) {
            lastTyping = now
            viewModelScope.launch { runCatching { api.typing(conversationId) } }
        }
    }

    fun addMedia(uri: Uri) {
        val type = uploader.typeOf(uri) ?: run {
            error = errorText(getApplication(), com.mensaju.app.data.ApiException(400, "attachment_type_mismatch"))
            return
        }
        if (staged.size < MAX_FILES) staged.add(StagedMedia(uri, type))
        if (staged.size != 1) viewOnce = false
    }

    fun removeMedia(item: StagedMedia) {
        staged.remove(item)
        if (staged.size != 1) viewOnce = false
    }

    /** A file from the system picker, sent as a document if its type is one that can be (`documentMimeType`). */
    fun addDocument(uri: Uri) {
        val name = uploader.displayName(uri)
        if (name == null || documentMimeType(name) == null) {
            error = errorText(getApplication(), com.mensaju.app.data.ApiException(400, "attachment_type_mismatch"))
            return
        }
        if (staged.size < MAX_FILES) staged.add(StagedMedia(uri, "document", name))
        viewOnce = false
    }

    fun captureUri(video: Boolean): Uri = uploader.newCaptureUri(if (video) "mp4" else "jpg")

    fun send() {
        editing?.let { message ->
            val text = draft.trim()
            if (text.isEmpty()) return
            editing = null
            draft = ""
            viewModelScope.launch {
                runCatching { api.edit(message.id, text) }
                    .onSuccess { merge(listOf(it)) }
                    .onFailure { error = errorText(getApplication(), it) }
            }
            return
        }
        val text = draft.trim().ifEmpty { null }
        if (text == null && staged.isEmpty()) return
        // Documents can't be seen only once.
        val once = viewOnce && staged.size == 1 && staged[0].type != "document"
        enqueue(Pending(UUID.randomUUID().toString(), text, staged.toList(), replyTo, once))
        draft = ""
        staged.clear()
        viewOnce = false
    }

    /** Sticker, location and contact travel alone: what is written stays in the box for later. */
    fun sendSticker(sticker: Sticker) {
        rememberSticker(sticker.id)
        enqueue(Pending(UUID.randomUUID().toString(), null, emptyList(), replyTo, false, sticker = sticker))
    }

    /** A GIF or sticker from KLIPY: alone, like a sticker, and not among the recent ones. */
    fun sendKlipy(pick: KlipyPick) =
        enqueue(Pending(UUID.randomUUID().toString(), null, emptyList(), replyTo, false, sticker = Klipy.asSticker(pick), klipy = pick))

    fun sendLocation(location: MessageLocation) =
        enqueue(Pending(UUID.randomUUID().toString(), null, emptyList(), replyTo, false, location = location))

    fun sendContact(contact: MessageContact) =
        enqueue(Pending(UUID.randomUUID().toString(), null, emptyList(), replyTo, false, contact = contact))

    private fun enqueue(item: Pending) {
        pending.add(item)
        replyTo = null
        viewModelScope.launch { process(item.clientId) }
    }

    // ---- Stickers ----

    /** The client KLIPY is searched with: the app's own, but nothing of ours goes with it. */
    val http: okhttp3.OkHttpClient get() = api.http
    private var klipy: KlipyConfigResponse? = null

    /** Asked once per conversation screen; a failure is asked again next time. */
    suspend fun klipyConfig(): KlipyConfigResponse = klipy ?: api.klipyConfig().also { klipy = it }

    var stickers by mutableStateOf<StickersResponse?>(null); private set
    var stickersError by mutableStateOf<String?>(null); private set
    private val stickerPrefs = application.getSharedPreferences("stickers", android.content.Context.MODE_PRIVATE)

    /** Loads what can be sent here the first time the picker opens, or again after it failed. */
    fun loadStickers() {
        if (stickers != null) return
        stickersError = null
        viewModelScope.launch {
            runCatching { api.stickers(conversationId) }
                .onSuccess { stickers = it }
                .onFailure { stickersError = errorText(getApplication(), it) }
        }
    }

    /** The ids of the stickers sent last, newest first, as the web keeps them (`messages.recentStickers`). */
    fun recentStickers(): List<String> =
        stickerPrefs.getString("recent", "").orEmpty().split(',').filter { it.isNotEmpty() }

    private fun rememberSticker(id: String) {
        val recent = (listOf(id) + recentStickers().filter { it != id }).take(RECENT_STICKERS)
        stickerPrefs.edit().putString("recent", recent.joinToString(",")).apply()
    }

    // ---- Voice notes ----

    private val recorder = VoiceRecorder(application)
    private var recordingJob: Job? = null
    var recording by mutableStateOf(false); private set
    var recordingMs by mutableLongStateOf(0L); private set
    /** The loudness of the last moments, 0 to 100, drawn while it records. */
    val recordingLevels = mutableStateListOf<Int>()

    /** Starts a voice note (the microphone permission is already granted). */
    fun startRecording() {
        if (recording) return
        try {
            recorder.start()
        } catch (e: Exception) {
            error = getApplication<Application>().getString(com.mensaju.app.R.string.error_microphone)
            return
        }
        recording = true
        recordingLevels.clear()
        recordingJob = viewModelScope.launch {
            var lastTypingAt = 0L
            while (recording) {
                val level = recorder.sample()
                recordingLevels.add(minOf(100, (level * 150).toInt()))
                if (recordingLevels.size > LIVE_LEVELS) recordingLevels.removeAt(0)
                recordingMs = recorder.elapsedMs
                if (recordingMs - lastTypingAt > 4_000 || lastTypingAt == 0L) {
                    lastTypingAt = recordingMs.coerceAtLeast(1)
                    launch { runCatching { api.typing(conversationId, "audio") } }
                }
                delay(VoiceRecorder.SAMPLE_MS)
            }
        }
    }

    fun cancelRecording() {
        if (!recording) return
        stopLoop()
        recorder.cancel()
    }

    /** Stops and sends it; one shorter than half a second is dropped, as on the web. */
    fun finishRecording() {
        if (!recording) return
        stopLoop()
        val done = recorder.finish() ?: return
        enqueue(
            Pending(
                UUID.randomUUID().toString(), null, listOf(StagedMedia(done.uri, "audio")), replyTo, false,
                voice = done.voice,
            ),
        )
    }

    private fun stopLoop() {
        recording = false
        recordingJob?.cancel()
        recordingJob = null
        recordingMs = 0
    }

    fun retry(clientId: String) {
        val index = pending.indexOfFirst { it.clientId == clientId }
        if (index < 0) return
        pending[index] = pending[index].copy(failed = false, error = null)
        viewModelScope.launch { process(clientId) }
    }

    fun discard(clientId: String) {
        pending.removeAll { it.clientId == clientId }
    }

    private fun updatePending(clientId: String, change: (Pending) -> Pending) {
        val index = pending.indexOfFirst { it.clientId == clientId }
        if (index >= 0) pending[index] = change(pending[index])
    }

    /** One at a time per conversation, in the order they were written. */
    private suspend fun process(clientId: String) = outbox.withLock {
        val item = pending.firstOrNull { it.clientId == clientId } ?: return@withLock
        try {
            val attachments = item.uploaded.toMutableList()
            val toUpload = item.media.drop(attachments.size)
            val total = item.media.size.coerceAtLeast(1)
            for (media in toUpload) {
                val done = attachments.size
                val prepared: PreparedMedia = uploader.prepare(media.uri, media.type, media.fileName, item.voice)
                val attachment = uploader.upload(prepared, conversationId) { fraction ->
                    viewModelScope.launch { updatePending(clientId) { it.copy(progress = (done + fraction) / total) } }
                }
                attachments.add(attachment)
                updatePending(clientId) { it.copy(uploaded = attachments.toList(), progress = (done + 1f) / total) }
            }
            val message = api.send(
                SendMessageRequest(
                    conversationId = conversationId,
                    text = item.text,
                    attachments = attachments.ifEmpty { null },
                    viewOnce = if (item.viewOnce) true else null,
                    replyToId = item.replyTo?.id,
                    stickerId = if (item.klipy == null) item.sticker?.id else null,
                    klipy = item.klipy,
                    location = item.location,
                    contact = item.contact,
                    clientId = clientId,
                ),
            )
            pending.removeAll { it.clientId == clientId }
            merge(listOf(message))
            if (!staff && conversation?.requestPending == true) refreshConversation()
        } catch (e: Exception) {
            updatePending(clientId) { it.copy(failed = true, error = errorText(getApplication(), e)) }
        }
    }

    // ---- What one does with a message ----

    fun startEdit(message: Message) {
        editing = message
        replyTo = null
        draft = message.text.orEmpty()
    }

    fun cancelEdit() {
        editing = null
        draft = ""
    }

    private fun act(block: suspend () -> Unit) = viewModelScope.launch {
        try {
            block()
        } catch (e: Exception) {
            error = errorText(getApplication(), e)
        }
    }

    fun react(message: Message, emoji: String) = act {
        val mine = message.reactions[mySide]
        val reactions = api.react(message.id, if (mine == emoji) null else emoji)
        replace(message.id) { it.copy(reactions = reactions) }
    }

    fun delete(message: Message) = act {
        api.deleteForEveryone(message.id)
        replace(message.id) { it.copy(deletedAt = Instant.now().toString(), text = null, attachments = emptyList()) }
    }

    fun vote(message: Message, optionId: String) = act {
        val poll = message.poll ?: return@act
        val mine = poll.votes[mySide].orEmpty()
        val next = when {
            optionId in mine -> mine - optionId
            poll.multiple -> mine + optionId
            else -> listOf(optionId)
        }
        val updated = api.vote(message.id, next)
        replace(message.id) { it.copy(poll = updated) }
    }

    fun answer(message: Message, optionId: String) {
        val clientId = UUID.randomUUID().toString()
        act {
            val sent = api.send(
                SendMessageRequest(
                    conversationId = conversationId,
                    interactiveReply = InteractiveReply(message.id, optionId),
                    clientId = clientId,
                ),
            )
            merge(listOf(sent))
        }
    }

    /** The link of a view-once photo or video, which can be opened once. */
    suspend fun openViewOnce(message: Message): Pair<String, String>? = try {
        val opened = api.openViewOnce(message.id)
        replace(message.id) { it.copy(viewOnce = it.viewOnce?.copy(viewedAt = Instant.now().toString())) }
        opened.type to opened.url
    } catch (e: Exception) {
        error = errorText(getApplication(), e)
        null
    }

    /** A download link for a file that came without one or whose link expired. */
    fun resolveUrl(attachment: Attachment) {
        if (urls.containsKey(attachment.s3Key)) return
        urls[attachment.s3Key] = ""
        viewModelScope.launch {
            runCatching { api.attachmentUrl(conversationId, attachment.s3Key) }
                .onSuccess { urls[attachment.s3Key] = it }
                .onFailure { urls.remove(attachment.s3Key) }
        }
    }

    // ---- The conversation ----

    fun toggleMute() = act {
        val c = conversation ?: return@act
        api.setPreferences(c.id, muted = !c.muted)
        conversation = c.copy(muted = !c.muted)
    }

    fun accept() = act {
        conversation = api.acceptRequest(conversationId)
        markReadIfVisible()
    }

    fun toggleBlock() = act {
        val c = conversation ?: return@act
        if (c.blocked) api.unblock(c.id) else api.block(c.id)
        conversation = c.copy(blocked = !c.blocked)
    }

    fun rename(name: String) = act {
        api.renameCustomer(conversationId, name.trim().ifEmpty { null })
        refreshConversation()
    }

    override fun onCleared() {
        recorder.cancel()
        container.notifier.openConversationId = null
        listener?.close()
    }

    private companion object {
        /** The web lets one message carry up to 10 files. */
        const val MAX_FILES = 10
        /** Recent stickers kept, as the web's `RECENT_MAX`. */
        const val RECENT_STICKERS = 16
        const val LIVE_LEVELS = 40
    }
}

/** Whether `message` was sent at most `windowMs` ago. */
fun withinWindow(message: Message, windowMs: Long): Boolean {
    val at = runCatching { Instant.parse(message.createdAt) }.getOrNull() ?: return false
    return System.currentTimeMillis() - at.toEpochMilli() < windowMs
}
