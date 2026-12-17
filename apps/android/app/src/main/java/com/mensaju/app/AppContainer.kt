package com.mensaju.app

import android.content.Context
import com.mensaju.app.auth.StaffAuth
import com.mensaju.app.data.Api
import com.mensaju.app.data.Conversation
import com.mensaju.app.data.ConversationChangedEvent
import com.mensaju.app.data.Session
import com.mensaju.app.data.SessionStore
import com.mensaju.app.data.conversation
import com.mensaju.app.data.translatePreview
import com.mensaju.app.push.Notifier
import com.mensaju.app.push.PushRegistrar
import com.mensaju.app.push.firebaseConfigured
import com.mensaju.app.realtime.Realtime
import com.mensaju.app.ui.conversationTitle
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.launch

/** What the whole app shares, built once in MensajuApp (no DI framework: this is all of it). */
class AppContainer(private val context: Context) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    val sessions = SessionStore(context)
    val staffAuth = StaffAuth(context)
    val api = Api(sessions, staffToken = { staffAuth.token() }, onUnauthorized = { scope.launch { signOut() } })
    val realtime = Realtime(api)
    val notifier = Notifier(context)
    val push = PushRegistrar(api, sessions) { firebaseConfigured(context) }

    /** The conversations seen lately, to name the ones a notification is about. */
    val conversations = ConcurrentHashMap<String, Conversation>()

    /** Photos and videos another app shared with Mensaju, waiting for a conversation to go to. */
    val sharedMedia = MutableSharedFlow<List<android.net.Uri>>(replay = 1)

    fun start() {
        notifier.createChannels()
        scope.launch {
            sessions.session.collect { session ->
                if (session == Session.SignedOut) {
                    realtime.stop()
                    conversations.clear()
                } else {
                    realtime.start()
                    push.register()
                }
            }
        }
        scope.launch { realtime.inboxEvents.collect { onInboxEvent(it.name, it.data) } }
    }

    /**
     * Without Firebase in this build, a new message from the other side is shown from realtime while
     * the app is alive. With Firebase, the server's push does it (and would show it twice).
     */
    private fun onInboxEvent(name: String, data: String) {
        if (push.available || (name != "conversation.created" && name != "conversation.updated")) return
        val event = runCatching { api.json.decodeFromString<ConversationChangedEvent>(data) }.getOrNull() ?: return
        if (event.messageId == null) return
        val staff = sessions.session.value == Session.Staff
        val fromOtherSide = event.senderType == (if (staff) "customer" else "agent")
        if (!fromOtherSide) return
        scope.launch {
            val conversation = conversations[event.conversationId]
                ?: runCatching { api.conversation(event.conversationId) }.getOrNull()?.also { conversations[it.id] = it }
                ?: return@launch
            if (conversation.muted || conversation.archived) return@launch
            val body = translatePreview(event.lastMessagePreview.orEmpty(), api.language)
            notifier.showMessage(event.conversationId, conversationTitle(context, conversation, staff), body)
        }
    }

    suspend fun signOut() {
        push.unregister()
        if (sessions.session.value == Session.Staff) runCatching { staffAuth.signOut() }
        notifier.clearAll()
        sessions.clear()
    }
}
