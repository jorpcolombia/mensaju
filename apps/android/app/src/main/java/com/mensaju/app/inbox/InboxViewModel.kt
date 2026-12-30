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
import com.mensaju.app.data.ConversationsPage
import com.mensaju.app.data.LastMessage
import com.mensaju.app.data.MeResponse
import com.mensaju.app.data.MyAccount
import com.mensaju.app.data.OwnCustomer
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
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.merge
import kotlinx.coroutines.launch

enum class InboxTab { Chats, Requests, Archived }

/**
 * One inbox for everyone, like `/conversations` in the web: a customer's threads (and their message
 * requests), or for someone signed in to Clerk the conversations of the accounts they can read, with an
 * account filter and search, merged with what organizations write to them (`own` rows, read with their
 * customer token: `AppContainer.ownApi`). Realtime events update the row they are about; the list is never
 * reloaded per message, only when a channel starts listening and may have missed something.
 */
class InboxViewModel(application: Application) : AndroidViewModel(application) {
    private val container = (application as MensajuApp).container
    private val api = container.api
    val staff = container.sessions.session.value == Session.Staff

    var me by mutableStateOf<MeResponse?>(null); private set
    var accountId by mutableStateOf<String?>(null); private set
    var tab by mutableStateOf(InboxTab.Chats); private set
    var query by mutableStateOf("")

    /** Their side's list: the team's conversations, or a customer's own when that is the session. */
    var conversations by mutableStateOf<List<Conversation>>(emptyList()); private set

    /** On the team side, those where they are the customer (Chats or Archived, as the tab). */
    var received by mutableStateOf<List<Conversation>>(emptyList()); private set

    /** The customer token of someone on the team side, once exchanged (`AppContainer.loadOwnCustomer`). */
    var own by mutableStateOf<OwnCustomer>(OwnCustomer.Loading); private set
    var requestCount by mutableStateOf(0); private set
    private var mainArchived by mutableStateOf(0)
    private var receivedArchived by mutableStateOf(0)
    val archivedCount: Int get() = mainArchived + if (showOwn) receivedArchived else 0
    var loading by mutableStateOf(false); private set
    var error by mutableStateOf<String?>(null); private set
    private var nextCursor by mutableStateOf<String?>(null)
    private var receivedCursor by mutableStateOf<String?>(null)
    private var loadJob: Job? = null

    /** Conversations where the other side is writing now, with what (text or audio), by `InboxRow.key`. */
    val typing = mutableStateMapOf<String, String>()
    private val typingJobs = mutableMapOf<String, Job>()

    /** The accounts of a member of a team that they can read. */
    val readableAccounts: List<MyAccount> get() = me?.accounts.orEmpty().filter { it.canRead }
    val sendableAccounts: List<MyAccount> get() = me?.accounts.orEmpty().filter { it.canSend }

    /** What organizations write to the person is theirs: it shows with all the accounts or with their personal one. */
    private val personal: Boolean
        get() = accountId == null || me?.accounts.orEmpty().any { it.id == accountId && it.ownerType == "individual" }

    /** Whether the team side shows their own conversations now. */
    val showOwn: Boolean get() = staff && personal && own is OwnCustomer.Ready

    private val searching: Boolean get() = staff && query.trim().length >= 2

    /** The list on screen, both sides merged like `combineInboxes` in the web. */
    val rows: List<InboxRow>
        get() {
            if (!staff) return conversations.map { InboxRow(it, own = true) }
            val shownReceived = if (!showOwn) emptyList() else if (searching) received.filter { matches(it) } else received
            if (tab == InboxTab.Requests) return shownReceived.map { InboxRow(it, own = true) }
            if (searching) return conversations.map { InboxRow(it, false) } + shownReceived.map { InboxRow(it, true) }
            return combineInboxes(
                InboxPart(conversations, more = nextCursor != null),
                InboxPart(shownReceived, more = showOwn && receivedCursor != null),
            )
        }

    private fun matches(c: Conversation) = c.accountName.orEmpty().contains(query.trim(), ignoreCase = true)

    init {
        if (staff) viewModelScope.launch { runCatching { api.me() }.onSuccess { me = it } }
        // Collected before the first load, so a channel that attaches during it is not missed.
        viewModelScope.launch {
            merge(container.realtime.inboxReattached, container.ownRealtime.inboxReattached).collectSettled(REATTACH_QUIET_MS) {
                // Let a load under way show its rows first instead of cancelling it.
                while (loadJob?.isActive == true) loadJob?.join()
                reload()
            }
        }
        // The first value loads the list; a token that arrives later (or a phone just confirmed) loads it again.
        viewModelScope.launch {
            container.ownCustomer.collect { next ->
                val changed = (own is OwnCustomer.Ready) != (next is OwnCustomer.Ready) || loadJob == null
                own = next
                if (changed) reload()
            }
        }
        viewModelScope.launch { container.realtime.inboxEvents.collect { onEvent(it.name, it.data, own = !staff) } }
        if (staff) viewModelScope.launch { container.ownRealtime.inboxEvents.collect { onEvent(it.name, it.data, own = true) } }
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

    /** They confirmed a phone, or the exchange failed: ask for their customer token again. */
    fun retryOwn() {
        viewModelScope.launch { container.loadOwnCustomer(force = true) }
    }

    private fun client(own: Boolean) = if (own && staff) container.ownApi else api

    private suspend fun page(own: Boolean, before: String? = null): ConversationsPage =
        if (own && staff) {
            container.ownApi.conversations(before = before, archived = tab == InboxTab.Archived, requests = tab == InboxTab.Requests)
        } else {
            api.conversations(
                before = before,
                accountId = accountId,
                q = query.trim().takeIf { searching },
                archived = tab == InboxTab.Archived,
                requests = tab == InboxTab.Requests,
            )
        }

    fun reload(debounce: Boolean = false) {
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            if (debounce) delay(350)
            loading = true
            error = null
            try {
                coroutineScope {
                    // On the team side the requests are only theirs, as a customer.
                    val main = if (staff && tab == InboxTab.Requests) null else async { page(own = !staff) }
                    val ownPage = if (showOwn) async { runCatching { page(own = true) } } else null
                    main?.await().let { page ->
                        conversations = page?.conversations.orEmpty()
                        nextCursor = page?.nextCursor
                        if (page != null && tab == InboxTab.Chats) {
                            if (!staff) page.requestCount?.let { requestCount = it }
                            mainArchived = page.archivedCount ?: 0
                        }
                        page?.let { delivered(it.conversations, own = !staff) }
                    }
                    if (ownPage == null) {
                        received = emptyList()
                        receivedCursor = null
                    } else {
                        ownPage.await().onSuccess { page ->
                            received = page.conversations
                            receivedCursor = page.nextCursor
                            if (tab == InboxTab.Chats) {
                                page.requestCount?.let { requestCount = it }
                                receivedArchived = page.archivedCount ?: 0
                            }
                            delivered(page.conversations, own = true)
                        }.onFailure { if (it !is CancellationException) error = errorText(getApplication(), it) }
                    }
                }
            } catch (e: Exception) {
                if (e !is CancellationException) error = errorText(getApplication(), e)
            } finally {
                loading = false
            }
        }
    }

    /** The phone has them now, read or not: the other side sees two ticks. */
    private suspend fun delivered(list: List<Conversation>, own: Boolean) {
        remember(list, own)
        runCatching { client(own).markDelivered(list.filter { it.unreadCount > 0 }.map { it.id }) }
    }

    fun loadMore() {
        if (loading) return
        val cursor = nextCursor
        val ownCursor = receivedCursor?.takeIf { showOwn && !searching }
        if (cursor == null && ownCursor == null) return
        nextCursor = null
        receivedCursor = null
        viewModelScope.launch {
            if (cursor != null) {
                runCatching { page(own = !staff, before = cursor) }.onSuccess { page ->
                    val known = conversations.map { it.id }.toSet()
                    conversations = conversations + page.conversations.filter { it.id !in known }
                    nextCursor = page.nextCursor
                    remember(page.conversations, own = !staff)
                }.onFailure { nextCursor = cursor }
            }
            if (ownCursor != null) {
                runCatching { page(own = true, before = ownCursor) }.onSuccess { page ->
                    val known = received.map { it.id }.toSet()
                    received = received + page.conversations.filter { it.id !in known }
                    receivedCursor = page.nextCursor
                    remember(page.conversations, own = true)
                }.onFailure { receivedCursor = ownCursor }
            }
        }
    }

    /** `own`: seen as the customer. On the team side those go apart, and open on the customer's side. */
    private fun remember(list: List<Conversation>, own: Boolean) = list.forEach {
        if (own && staff) {
            container.ownConversations[it.id] = it
            container.ownConversationIds.add(it.id)
        } else {
            container.conversations[it.id] = it
        }
    }

    // The two lists, by side: `own` is the customer's side, the only one of a customer session.
    private fun sideList(own: Boolean) = if (own && staff) received else conversations

    private fun setList(own: Boolean, value: List<Conversation>) {
        if (own && staff) received = value else conversations = value
    }

    private fun update(id: String, own: Boolean, change: (Conversation) -> Conversation) {
        setList(own, sideList(own).map { if (it.id == id) change(it).also { c -> remember(listOf(c), own) } else it })
    }

    /** What a row shows when the thread is opened: nothing unread. */
    fun opened(row: InboxRow) = update(row.conversation.id, row.own) { it.copy(unreadCount = 0, markedUnread = false) }

    private fun onEvent(name: String, data: String, own: Boolean) {
        val json = api.json
        val mySide = if (own) "customer" else "agent"
        val key = { id: String -> rowKey(id, own) }
        when (name) {
            "conversation.created", "conversation.updated" -> {
                val event = runCatching { json.decodeFromString<ConversationChangedEvent>(data) }.getOrNull() ?: return
                if (!own && accountId != null && event.accountId != accountId) return
                if (own && staff && !showOwn) return
                val list = sideList(own)
                val existing = list.firstOrNull { it.id == event.conversationId }
                val fromOther = event.senderType != null && event.senderType != mySide
                if (existing == null || event.messageId == null) {
                    // A new conversation, or a change we can't tell from the event: ask for the row.
                    refreshRow(event.conversationId, own)
                    return
                }
                typing.remove(key(event.conversationId))
                val changed = existing.copy(
                    lastMessageAt = event.lastMessageAt ?: existing.lastMessageAt,
                    lastMessagePreview = event.lastMessagePreview ?: existing.lastMessagePreview,
                    lastMessage = event.senderType?.let { LastMessage(it, "sent") } ?: existing.lastMessage,
                    unreadCount = existing.unreadCount + if (fromOther) 1 else 0,
                )
                setList(own, sorted(listOf(changed) + list.filter { it.id != changed.id }))
                remember(listOf(changed), own)
                if (fromOther) viewModelScope.launch { runCatching { client(own).markDelivered(listOf(changed.id)) } }
            }
            "conversation.read" -> {
                val event = runCatching { json.decodeFromString<ConversationIdEvent>(data) }.getOrNull() ?: return
                update(event.conversationId, own) { it.copy(unreadCount = 0, markedUnread = false) }
            }
            "conversation.status" -> {
                val event = runCatching { json.decodeFromString<ConversationIdEvent>(data) }.getOrNull() ?: return
                val status = event.status ?: return
                update(event.conversationId, own) { c -> c.copy(lastMessage = c.lastMessage?.copy(status = status)) }
            }
            "typing" -> {
                val event = runCatching { json.decodeFromString<ConversationIdEvent>(data) }.getOrNull() ?: return
                val k = key(event.conversationId)
                typing[k] = event.kind ?: "text"
                typingJobs[k]?.cancel()
                typingJobs[k] = viewModelScope.launch {
                    delay(6_000)
                    typing.remove(k)
                }
            }
        }
    }

    fun rowKey(id: String, own: Boolean) = (if (own) "customer:" else "agent:") + id

    private fun refreshRow(id: String, own: Boolean) = viewModelScope.launch {
        val fresh = runCatching { client(own).conversation(id) }.getOrNull() ?: return@launch
        remember(listOf(fresh), own)
        val belongs = when (tab) {
            InboxTab.Chats -> !fresh.archived && !(fresh.requestPending && own) && !fresh.blocked
            InboxTab.Archived -> fresh.archived
            InboxTab.Requests -> own && (fresh.requestPending || fresh.blocked)
        }
        if (!own && accountId != null && fresh.accountId != accountId) return@launch
        val others = sideList(own).filter { it.id != id }
        setList(own, if (belongs) sorted(listOf(fresh) + others) else others)
        if (!belongs && own && fresh.requestPending) requestCount = requestCount.coerceAtLeast(1)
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

    fun togglePin(row: InboxRow) = act {
        val c = row.conversation
        client(row.own).setPreferences(c.id, pinned = !c.pinned)
        update(c.id, row.own) { it.copy(pinned = !c.pinned) }
        setList(row.own, sorted(sideList(row.own)))
    }

    fun toggleMute(row: InboxRow) = act {
        val c = row.conversation
        client(row.own).setPreferences(c.id, muted = !c.muted)
        update(c.id, row.own) { it.copy(muted = !c.muted) }
    }

    fun toggleArchive(row: InboxRow) = act {
        val c = row.conversation
        client(row.own).setPreferences(c.id, archived = !c.archived)
        setList(row.own, sideList(row.own).filter { it.id != c.id })
        val change = if (c.archived) -1 else 1
        if (row.own && staff) receivedArchived += change else mainArchived += change
    }

    fun markUnread(row: InboxRow) = act {
        client(row.own).setPreferences(row.conversation.id, unread = true)
        update(row.conversation.id, row.own) { it.copy(markedUnread = true) }
    }

    /** Requests are only theirs as a customer. */
    fun accept(row: InboxRow) = act {
        client(true).acceptRequest(row.conversation.id)
        setList(true, sideList(true).filter { it.id != row.conversation.id })
        requestCount = (requestCount - 1).coerceAtLeast(0)
    }

    fun toggleBlock(row: InboxRow) = act {
        val c = row.conversation
        if (c.blocked) client(true).unblock(c.id) else client(true).block(c.id)
        update(c.id, true) { it.copy(blocked = !c.blocked) }
    }
}
