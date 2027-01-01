package com.mensaju.app.realtime

import android.util.Log
import com.mensaju.app.data.Api
import com.mensaju.app.data.ablyTokenRequest
import io.ably.pubsub.device.PubSubDevice
import io.ably.pubsub.http.Auth
import io.ably.pubsub.realtime.Channel
import io.ably.pubsub.realtime.ChannelState
import io.ably.pubsub.realtime.PubSubRealtimeClient as AblyRealtime
import io.ably.pubsub.types.Message as AblyMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.runBlocking

/** One event of a channel: its name and its JSON. */
data class RealtimeEvent(val name: String, val data: String)

/**
 * Ably, the way the web uses it: the client only listens, publishing goes through the API, and its
 * tokens come from `POST /ably/token`. One connection listens to the notifications channels of
 * whoever is signed in (new messages, ticks, typing) and another to the conversation open on screen,
 * with its presence ("en línea"). Without realtime the app still works: lists reload when shown.
 */
class Realtime(private val api: Api) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val inbox = MutableSharedFlow<RealtimeEvent>(extraBufferCapacity = 64)
    private var notifications: AblyRealtime? = null

    /** What happens in any of the conversations of whoever is signed in. */
    val inboxEvents: SharedFlow<RealtimeEvent> = inbox.asSharedFlow()

    private val reattached = MutableSharedFlow<Unit>(extraBufferCapacity = 1, onBufferOverflow = BufferOverflow.DROP_OLDEST)

    /**
     * A notifications channel started listening without continuity (the first time, or after a long
     * disconnection): what happened before is not in `inboxEvents`. One per channel, so several at once.
     */
    val inboxReattached: SharedFlow<Unit> = reattached.asSharedFlow()

    private fun client(conversationId: String?): AblyRealtime {
        // The device build of Ably's SDK: the account's per-user (MAU) pricing refuses any other.
        return PubSubDevice.clientBuilder()
            .authCallback {
                // Runs on Ably's own thread, which waits for it.
                runBlocking { Auth.TokenRequest.fromJson(api.ablyTokenRequest(conversationId)) }
            }
            .echoMessages(false)
            .build()
    }

    @Synchronized
    fun start() {
        if (notifications != null) return
        val ably = runCatching { client(null) }.getOrElse { Log.w(TAG, "Ably unavailable", it); return }
        notifications = ably
        // The token names the notification channels it allows; listening to every one of them
        // means asking which they are, so the channel list comes from the token's capability.
        ably.connection.on { change ->
            Log.i(TAG, "Notifications ${change.previous} -> ${change.current} ${change.reason?.message.orEmpty()}")
            if (change.current.name == "connected") subscribeNotifications(ably)
        }
    }

    private val subscribed = mutableSetOf<String>()

    private fun subscribeNotifications(ably: AblyRealtime) {
        val capability = runCatching { ably.auth.tokenDetails?.capability }.getOrNull() ?: return
        val names = Regex("\"([^\"]+:notifications)\"").findAll(capability).map { it.groupValues[1] }.toList()
        synchronized(subscribed) {
            for (name in names) {
                if (!subscribed.add(name)) continue
                Log.i(TAG, "Listening to $name")
                val channel = ably.channels.get(name)
                // Before subscribing, which attaches the channel.
                channel.on(ChannelState.attached) { change ->
                    if (change.resumed.not()) reattached.tryEmit(Unit)
                }
                channel.subscribe { message -> inbox.tryEmit(message.toEvent()) }
            }
        }
    }

    @Synchronized
    fun stop() {
        notifications?.close()
        notifications = null
        synchronized(subscribed) { subscribed.clear() }
    }

    /** Listens to one conversation until `close()`. */
    fun conversation(
        conversationId: String,
        onEvent: (RealtimeEvent) -> Unit,
        onPeerOnline: (Boolean) -> Unit,
        onReattached: () -> Unit,
    ): ConversationListener = ConversationListener(client(conversationId), conversationId, onEvent, onPeerOnline, onReattached)

    class ConversationListener internal constructor(
        private val ably: AblyRealtime,
        conversationId: String,
        onEvent: (RealtimeEvent) -> Unit,
        private val onPeerOnline: (Boolean) -> Unit,
        onReattached: () -> Unit,
    ) {
        private val channel: Channel = ably.channels.get("conversation:$conversationId")
        private var present = false

        init {
            channel.subscribe { message -> onEvent(message.toEvent()) }
            channel.on(ChannelState.attached) { change ->
                // Not resumed: something may have been sent while nobody listened.
                if (change.resumed.not()) onReattached()
            }
            channel.presence.subscribe { checkPeer() }
            channel.attach()
        }

        private fun checkPeer() {
            runCatching {
                // By connection: the token's clientId is not always known on this side.
                val mine = ably.connection.id
                onPeerOnline(channel.presence.get(false).any { it.connectionId != mine })
            }
        }

        /** "En línea" for the other side while the conversation is on screen. */
        fun setPresent(visible: Boolean) {
            if (visible == present) return
            present = visible
            runCatching { if (visible) channel.presence.enter(null, null) else channel.presence.leave(null) }
        }

        fun close() {
            runCatching { channel.presence.leave(null) }
            ably.close()
        }
    }

    private companion object {
        const val TAG = "Realtime"
    }
}

private fun AblyMessage.toEvent() = RealtimeEvent(name ?: "", data?.toString() ?: "{}")
