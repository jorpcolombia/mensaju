package com.mensaju.app.push

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import com.mensaju.app.MensajuApp

/**
 * Firebase Cloud Messaging. The server (`lib/pushTransports.ts`) sends a `notification` with the
 * title and body, plus `data.conversationId`: with the app in the background Android shows it on its
 * own and a tap opens MainActivity with that extra; in the foreground it arrives here.
 */
class PushService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        (application as MensajuApp).container.push.onNewToken(token)
    }

    override fun onMessageReceived(message: RemoteMessage) {
        val conversationId = message.data["conversationId"] ?: return
        val title = message.notification?.title ?: return
        val body = message.notification?.body.orEmpty()
        val own = message.data["url"]?.contains("/received/") == true
        (application as MensajuApp).container.notifier.showMessage(conversationId, title, body, own)
    }
}
