package com.mensaju.app

import android.content.Context
import com.mensaju.app.auth.StaffAuth
import com.mensaju.app.data.Api
import com.mensaju.app.data.clerkCustomerSession
import com.mensaju.app.data.AppUpdate
import com.mensaju.app.data.DEFAULT_UPDATE_URL
import com.mensaju.app.data.appConfig
import com.mensaju.app.data.appUpdate
import com.mensaju.app.data.Conversation
import com.mensaju.app.data.ConversationChangedEvent
import com.mensaju.app.data.OwnCustomer
import com.mensaju.app.data.ownCustomerFrom
import com.mensaju.app.data.Session
import com.mensaju.app.data.SessionStore
import com.mensaju.app.data.conversation
import com.mensaju.app.data.deleteCustomerData
import com.mensaju.app.data.translatePreview
import com.mensaju.app.push.Notifier
import com.mensaju.app.push.PushRegistrar
import com.mensaju.app.push.firebaseConfigured
import com.mensaju.app.realtime.Realtime
import com.mensaju.app.thread.ApiOutboxSender
import com.mensaju.app.thread.Outbox
import com.mensaju.app.ui.conversationTitle
import com.mensaju.app.ui.errorText
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

/** What the whole app shares, built once in MensajuApp (no DI framework: this is all of it). */
class AppContainer(private val context: Context) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    val sessions = SessionStore(context)
    val staffAuth = StaffAuth(context)
    /** Whether this build must or should be updated; `checkVersion` and every `426 app_outdated` set it. */
    val update = MutableStateFlow<AppUpdate>(AppUpdate.None)

    /** The "new version" banner was closed: not shown again until the app restarts. */
    val updateBannerDismissed = MutableStateFlow(false)

    val api = Api(
        sessions,
        staffToken = { staffAuth.token() },
        onUnauthorized = { scope.launch { signOut() } },
        onOutdated = { url -> update.value = AppUpdate.Required(url?.takeIf { it.isNotBlank() } ?: DEFAULT_UPDATE_URL) },
    )
    val realtime = Realtime(api)

    /**
     * A member of a team as a customer: what organizations write to them, beside their accounts' conversations
     * (`InboxViewModel`). `ownApi` calls with that customer token, `ownRealtime` listens to its notifications.
     */
    val ownCustomer = MutableStateFlow<OwnCustomer>(OwnCustomer.Loading)
    private val ownExchange = Mutex()
    val ownApi = Api(
        sessions,
        staffToken = { null },
        // Expired (30 days) or revoked: a new one from the Clerk session.
        onUnauthorized = { scope.launch { loadOwnCustomer(force = true) } },
        onOutdated = { url -> update.value = AppUpdate.Required(url?.takeIf { it.isNotBlank() } ?: DEFAULT_UPDATE_URL) },
        fixedToken = { (ownCustomer.value as? OwnCustomer.Ready)?.token },
    )
    val ownRealtime = Realtime(ownApi)

    /** Conversations where the person on the team side is the customer, so they open on that side. */
    val ownConversationIds: MutableSet<String> = ConcurrentHashMap.newKeySet()

    /** Those seen lately, as the customer sees them (`conversations` has the team's view). */
    val ownConversations = ConcurrentHashMap<String, Conversation>()
    val notifier = Notifier(context)
    val push = PushRegistrar(api, sessions) { firebaseConfigured(context) }

    /** The conversations seen lately, to name the ones a notification is about. */
    val conversations = ConcurrentHashMap<String, Conversation>()

    /**
     * The messages on their way out, of every conversation: they keep going when the conversation's screen
     * closes (`ThreadViewModel` only shows them). `own` ones go with the member of a team's customer token.
     */
    val outbox = Outbox(scope, ApiOutboxSender(context) { own -> if (own) ownApi else api }) { errorText(context, it) }

    /** Photos and videos another app shared with Mensaju, waiting for a conversation to go to. */
    val sharedMedia = MutableSharedFlow<List<android.net.Uri>>(replay = 1)

    fun start() {
        notifier.createChannels()
        scope.launch {
            sessions.session.collect { session ->
                if (session == Session.SignedOut) {
                    realtime.stop()
                    ownRealtime.stop()
                    outbox.clear()
                    ownCustomer.value = OwnCustomer.Loading
                    conversations.clear()
                    ownConversationIds.clear()
                    ownConversations.clear()
                } else {
                    realtime.start()
                    push.register()
                    if (session == Session.Staff) loadOwnCustomer()
                }
            }
        }
        scope.launch { realtime.inboxEvents.collect { onInboxEvent(it.name, it.data, own = false) } }
        scope.launch { ownRealtime.inboxEvents.collect { onInboxEvent(it.name, it.data, own = true) } }
        scope.launch {
            ownCustomer.collect { if (it is OwnCustomer.Ready) ownRealtime.start() else ownRealtime.stop() }
        }
    }

    /**
     * Exchanges the Clerk session for their customer token (`POST /auth/clerk`), once per session unless
     * `force` (a 401, or they just confirmed a phone). `409 phone_required` until they have one.
     */
    suspend fun loadOwnCustomer(force: Boolean = false): OwnCustomer = ownExchange.withLock {
        val current = ownCustomer.value
        if (sessions.session.value != Session.Staff) return current
        if (!force && current is OwnCustomer.Ready) return current
        ownCustomer.value = OwnCustomer.Loading
        val next = ownCustomerFrom(runCatching { api.clerkCustomerSession() })
        // Signed out meanwhile: nothing to keep.
        if (sessions.session.value == Session.Staff) ownCustomer.value = next
        next
    }

    /**
     * Without Firebase in this build, a new message from the other side is shown from realtime while
     * the app is alive. With Firebase, the server's push does it (and would show it twice).
     */
    private fun onInboxEvent(name: String, data: String, own: Boolean) {
        if (push.available || (name != "conversation.created" && name != "conversation.updated")) return
        val event = runCatching { api.json.decodeFromString<ConversationChangedEvent>(data) }.getOrNull() ?: return
        if (event.messageId == null) return
        // Their own conversations: they are the customer there.
        val staff = !own && sessions.session.value == Session.Staff
        val fromOtherSide = event.senderType == (if (staff) "customer" else "agent")
        if (!fromOtherSide) return
        if (own) ownConversationIds.add(event.conversationId)
        val client = if (own) ownApi else api
        scope.launch {
            val cache = if (own) ownConversations else conversations
            val conversation = cache[event.conversationId]
                ?: runCatching { client.conversation(event.conversationId) }.getOrNull()?.also { cache[it.id] = it }
                ?: return@launch
            if (conversation.muted || conversation.archived) return@launch
            val body = translatePreview(event.lastMessagePreview.orEmpty(), api.language)
            notifier.showMessage(event.conversationId, conversationTitle(context, conversation, staff), body, own)
        }
    }

    /** Asks the server which builds it still serves (`MainActivity.onResume`: at start and whenever the app comes back to the front). */
    fun checkVersion() {
        scope.launch {
            val config = runCatching { api.appConfig().android }.getOrNull() ?: return@launch
            update.value = appUpdate(config, BuildConfig.VERSION_CODE)
        }
    }

    /**
     * Someone just signed in to Clerk (a code to their email, Google, a QR, or their phone with the ticket
     * the server gave): one inbox with their accounts' conversations and what organizations write to them,
     * as on the web. `own` is the customer session they already have, from a phone code.
     */
    suspend fun enterWithClerk(own: com.mensaju.app.data.CustomerSession? = null) {
        // Clerk sets its session a moment after signing in: the inbox's first calls need its token.
        withTimeoutOrNull(10_000) { while (staffAuth.token() == null) delay(200) }
        if (own != null) ownCustomer.value = OwnCustomer.Ready(own.token, own.customer.id)
        sessions.signInStaff()
    }

    /**
     * A customer deletes everything Mensaju keeps of them (`DELETE /customers/me`, what Play asks apps to
     * offer inside them), then signs out. Throws if the server refused, and nothing changed then.
     */
    suspend fun deleteCustomerData() {
        api.deleteCustomerData()
        signOut()
    }

    private val signingOut = AtomicBoolean(false)

    /** Once at a time: several calls failing with 401 together all ask for it. */
    suspend fun signOut() {
        if (!signingOut.compareAndSet(false, true)) return
        try {
            push.unregister()
            if (sessions.session.value == Session.Staff) runCatching { staffAuth.signOut() }
            notifier.clearAll()
            sessions.clear()
        } finally {
            signingOut.set(false)
        }
    }
}
