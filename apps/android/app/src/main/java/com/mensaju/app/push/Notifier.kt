package com.mensaju.app.push

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.mensaju.app.MainActivity
import com.mensaju.app.R

/**
 * Shows notifications of new messages. They come from Firebase (with the app closed) or, while the
 * app runs, from realtime. Tapping one opens its conversation.
 */
class Notifier(private val context: Context) {
    /** The conversation on screen right now: nothing is shown for it. */
    @Volatile var openConversationId: String? = null
        private set

    @Synchronized fun opened(conversationId: String) {
        openConversationId = conversationId
    }

    /** Only if it is still that one: the next conversation's screen may already have said it is open. */
    @Synchronized fun closed(conversationId: String) {
        if (openConversationId == conversationId) openConversationId = null
    }

    fun createChannels() {
        val manager = context.getSystemService(NotificationManager::class.java)
        val channel = NotificationChannel(
            CHANNEL_MESSAGES,
            context.getString(R.string.notification_channel_messages),
            NotificationManager.IMPORTANCE_HIGH,
        ).apply { description = context.getString(R.string.notification_channel_messages_description) }
        manager.createNotificationChannel(channel)
    }

    /** Before Android 13 there is no permission to ask for: only the switch in the system settings. */
    fun canNotify(): Boolean =
        (
            Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
                ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
            ) && NotificationManagerCompat.from(context).areNotificationsEnabled()

    @SuppressLint("MissingPermission") // canNotify() checks it.
    /** `own`: a conversation where the member of a team is the customer, which opens on that side. */
    fun showMessage(conversationId: String, title: String, body: String, own: Boolean = false) {
        if (conversationId == openConversationId || !canNotify()) return
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_CONVERSATION_ID, conversationId)
            putExtra(EXTRA_OWN, own)
        }
        val tap = PendingIntent.getActivity(
            context,
            conversationId.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = NotificationCompat.Builder(context, CHANNEL_MESSAGES)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(ContextCompat.getColor(context, R.color.brand))
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(tap)
            .build()
        // One per conversation: a newer message replaces the one before.
        runCatching { NotificationManagerCompat.from(context).notify(conversationId.hashCode(), notification) }
    }

    fun clear(conversationId: String) {
        NotificationManagerCompat.from(context).cancel(conversationId.hashCode())
    }

    fun clearAll() = NotificationManagerCompat.from(context).cancelAll()

    companion object {
        const val CHANNEL_MESSAGES = "messages"
        const val EXTRA_CONVERSATION_ID = "conversationId"
        const val EXTRA_OWN = "own"
        /** The push's `data.url`: `/conversations/received/…` when they are the customer. */
        const val EXTRA_URL = "url"
    }
}
