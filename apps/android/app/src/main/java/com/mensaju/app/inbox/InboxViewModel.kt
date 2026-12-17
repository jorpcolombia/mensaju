package com.mensaju.app.inbox

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.mensaju.app.MensajuApp
import com.mensaju.app.data.Conversation
import com.mensaju.app.data.ConversationChangedEvent
import com.mensaju.app.data.ConversationIdEvent
import com.mensaju.app.data.LastMessage
import com.mensaju.app.data.MeResponse
import com.mensaju.app.data.MyAccount
import com.mensaju.app.data.Session
import com.mensaju.app.data.acceptRequest
import com.mensaju.app.data.block
import com.mensaju.app.data.conversation
import com.mensaju.app.data.conversations
import com.mensaju.app.data.markDelivered
import com.mensaju.app.data.me
import com.mensaju.app.data.setPreferences
import com.mensaju.app.data.unblock
import com.mensaju.app.ui.errorText
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

enum class InboxTab { Chats, Requests, Archived }

/**
 * One inbox for everyone, like `/conversations` in the web: a customer's threads (and their message
 * requests), or the conversations of the accounts a member of a team can read, with an account filter
 * and search. Realtime events update the row they are about; the list is never reloaded per message.
 */
class InboxViewModel(application: Application) : AndroidViewModel(application) {
    private val container = (application as MensajuApp).container
    private val api = container.api
    val staff = container.sessions.session.value == Session.Staff

    var me by mutableStateOf<MeResponse?>(null); private set
    var accountId by mutableStateOf<String?>(null); private set
    var tab by mutableStateOf(InboxTab.Chats); private set
    var query by mutableStateOf("")
    var conversations by mutableStateOf<List<Conversation>>(emptyList()); private set
    var requestCount by mutableStateOf(0); private set
    var archivedCount by mutableStateOf(0); private set
    var loading by mutableStateOf(false); private set
    var error by mutableStateOf<String?>(null); private set
    private var nextCursor: String? = null
    private var loadJob: Job? = null

    /** Conversations where the other side is writing now, with what (text or audio). */
    val typing = mutableStateMapOf<String, String>()
    private val typingJobs = mutableMapOf<String, Job>()

    /** The accounts of a member of a team that they can read. */
    val readableAccounts: List<MyAccount> get() = me?.accounts.orEmpty().filter { it.canRead }
    val sendableAccounts: List<MyAccount> get() = me?.accounts.orEmpty().filter { it.canSend }

    init {
        if (staff) viewModelScope.launch { runCatching { api.me() }.onSuccess { me = it } }
        reload()
        viewModelScope.launch { container.realtime.inboxEvents.collect { onEvent(it.name, it.data) } }
    }

    fun selectAccount(id: String?) {
        accountId = id
        reload()
    }

    fun selectTab(next: InboxTab) {
        tab = next
        reload()
    }

    fun search(text: String) {
        query = text
        if (text.isBlank() || text.trim().length >= 2) reload(debounce = true)
    }

    fun reload(debounce: Boolean = false) {
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            if (debounce) delay(350)
            loading = true
            error = null
            try {
                val page = api.conversations(
                    accountId = accountId,
                    q = query.trim().takeIf { staff && it.length >= 2 },
                    archived = tab == InboxTab.Archived,
                    requests = tab == InboxTab.Requests,
                )
                conversations = page.conversations
                nextCursor = page.nextCursor
                if (tab == InboxTab.Chats) {
                    page.requestCount?.let { requestCount = it }
                    archivedCount = page.archivedCount ?: 0
                }
                remember(page.conversations)
                // The phone has them now, read or not: the other side sees two ticks.
                runCatching { api.markDelivered(page.conversations.filter { it.unreadCount > 0 }.map { it.id }) }
            } catch (e: Exception) {
                if (e !is kotlinx.coroutines.CancellationException) error = errorText(getApplication(), e)
            } finally {
                loading = false
            }
        }
    }

    fun loadMore() {
        val cursor = nextCursor ?: return
        if (loading) return
        nextCursor = null
        viewModelScope.launch {
            runCatching {
                api.conversations(
                    before = cursor,
                    accountId = accountId,
                    q = query.trim().takeIf { staff && it.length >= 2 },
                    archived = tab == InboxTab.Archived,
                    requests = tab == InboxTab.Requests,
                )
            }.onSuccess { page ->
                val known = conversations.map { it.id }.toSet()
                conversations = conversations + page.conversations.filter { it.id !in known }
                nextCursor = page.nextCursor
                remember(page.conversations)
            }.onFailure { nextCursor = cursor }
        }
    }

    private fun remember(list: List<Conversation>) = list.forEach { container.conversations[it.id] = it }

    private fun update(id: String, change: (Conversation) -> Conversation) {
        conversations = conversations.map { if (it.id == id) change(it).also { c -> container.conversations[id] = c } else it }
    }

    /** What a row shows when the thread is opened: nothing unread. */
    fun opened(id: String) = update(id) { it.copy(unreadCount = 0, markedUnread = false) }

    private fun onEvent(name: String, data: String) {
        val json = api.json
        when (name) {
            "conversation.created", "conversation.updated" -> {
                val event = runCatching { json.decodeFromString<ConversationChangedEvent>(data) }.getOrNull() ?: return
                if (accountId != null && event.accountId != accountId) return
                val existing = conversations.firstOrNull { it.id == event.conversationId }
                val fromOther = event.senderType != null && event.senderType != (if (staff) "agent" else "customer")
                if (existing == null || event.messageId == null) {
                    // A new conversation, or a change we can't tell from the event: ask for the row.
                    refreshRow(event.conversationId)
                    return
                }
                typing.remove(event.conversationId)
                val changed = existing.copy(
                    lastMessageAt = event.lastMessageAt ?: existing.lastMessageAt,
                    lastMessagePreview = event.lastMessagePreview ?: existing.lastMessagePreview,
                    lastMessage = event.senderType?.let { LastMessage(it, "sent") } ?: existing.lastMessage,
                    unreadCount = existing.unreadCount + if (fromOther) 1 else 0,
                )
                conversations = sorted(listOf(changed) + conversations.filter { it.id != changed.id })
                container.conversations[changed.id] = changed
                if (fromOther) viewModelScope.launch { runCatching { api.markDelivered(listOf(changed.id)) } }
            }
            "conversation.read" -> {
                val event = runCatching { json.decodeFromString<ConversationIdEvent>(data) }.getOrNull() ?: return
                update(event.conversationId) { it.copy(unreadCount = 0, markedUnread = false) }
            }
            "conversation.status" -> {
                val event = runCatching { json.decodeFromString<ConversationIdEvent>(data) }.getOrNull() ?: return
                val status = event.status ?: return
                update(event.conversationId) { c -> c.copy(lastMessage = c.lastMessage?.copy(status = status)) }
            }
            "typing" -> {
                val event = runCatching { json.decodeFromString<ConversationIdEvent>(data) }.getOrNull() ?: return
                typing[event.conversationId] = event.kind ?: "text"
                typingJobs[event.conversationId]?.cancel()
                typingJobs[event.conversationId] = viewModelScope.launch {
                    delay(6_000)
                    typing.remove(event.conversationId)
                }
            }
        }
    }

    private fun refreshRow(id: String) = viewModelScope.launch {
        val fresh = runCatching { api.conversation(id) }.getOrNull() ?: return@launch
        container.conversations[id] = fresh
        val belongs = when (tab) {
            InboxTab.Chats -> !fresh.archived && !(fresh.requestPending && !staff) && !fresh.blocked
            InboxTab.Archived -> fresh.archived
            InboxTab.Requests -> fresh.requestPending || fresh.blocked
        }
        if (accountId != null && fresh.accountId != accountId) return@launch
        val others = conversations.filter { it.id != id }
        conversations = if (belongs) sorted(listOf(fresh) + others) else others
        if (!belongs && !staff && fresh.requestPending) requestCount = requestCount.coerceAtLeast(1)
    }

    private fun sorted(list: List<Conversation>) =
        list.sortedWith(compareByDescending<Conversation> { it.pinned }.thenByDescending { it.lastMessageAt ?: it.createdAt })

    // ---- What one person decides about a conversation ----

    private fun act(block: suspend () -> Unit) = viewModelScope.launch {
        try {
            block()
        } catch (e: Exception) {
            error = errorText(getApplication(), e)
        }
    }

    fun togglePin(c: Conversation) = act {
        api.setPreferences(c.id, pinned = !c.pinned)
        update(c.id) { it.copy(pinned = !c.pinned) }
        conversations = sorted(conversations)
    }

    fun toggleMute(c: Conversation) = act {
        api.setPreferences(c.id, muted = !c.muted)
        update(c.id) { it.copy(muted = !c.muted) }
    }

    fun toggleArchive(c: Conversation) = act {
        api.setPreferences(c.id, archived = !c.archived)
        conversations = conversations.filter { it.id != c.id }
        archivedCount += if (c.archived) -1 else 1
    }

    fun markUnread(c: Conversation) = act {
        api.setPreferences(c.id, unread = true)
        update(c.id) { it.copy(markedUnread = true) }
    }

    fun accept(c: Conversation) = act {
        api.acceptRequest(c.id)
        conversations = conversations.filter { it.id != c.id }
        requestCount = (requestCount - 1).coerceAtLeast(0)
    }

    fun toggleBlock(c: Conversation) = act {
        if (c.blocked) api.unblock(c.id) else api.block(c.id)
        update(c.id) { it.copy(blocked = !c.blocked) }
    }
}
