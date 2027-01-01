package com.mensaju.app

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.content.IntentCompat
import androidx.lifecycle.lifecycleScope
import com.mensaju.app.push.Notifier
import com.mensaju.app.ui.MensajuRoot
import com.mensaju.app.ui.theme.MensajuTheme
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    /** A conversation to open, from a tapped notification. */
    private val openConversation = MutableStateFlow<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        // Only the intent that started it: a recreation (rotation, theme, language) brings the same one back.
        if (savedInstanceState == null) handle(intent)
        val container = (application as MensajuApp).container
        setContent {
            MensajuTheme {
                MensajuRoot(container, openConversation)
            }
        }
    }

    override fun onResume() {
        super.onResume()
        // A build can be retired while the app is open in the background.
        (application as MensajuApp).container.checkVersion()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handle(intent)
    }

    private fun handle(intent: Intent?) {
        intent ?: return
        // Opened again from the recent apps: the intent is the old one (a notification already opened, media already shared).
        if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return
        val container = (application as MensajuApp).container
        // Debug builds only: sign in from adb without codes, to try the app on an emulator
        // (apps/android/CLAUDE.md, "Probar en el emulador").
        if (BuildConfig.DEBUG) {
            intent.getStringExtra("devCustomerToken")?.let { container.sessions.signInCustomer(it) }
            intent.getStringExtra("devClerkTicket")?.let { ticket ->
                lifecycleScope.launch {
                    runCatching { container.staffAuth.signInWithTicket(ticket) }
                        .onSuccess { container.enterWithClerk() }
                        .onFailure { android.util.Log.e("Dev", "Ticket sign-in failed", it) }
                }
            }
        }
        // Firebase puts the push's data in the extras; our own notifications too.
        intent.getStringExtra(Notifier.EXTRA_CONVERSATION_ID)?.let { id ->
            // Their own conversation (ours say so; a push says so by its web link).
            val own = intent.getBooleanExtra(Notifier.EXTRA_OWN, false) ||
                intent.getStringExtra(Notifier.EXTRA_URL)?.contains("/received/") == true
            if (own && container.sessions.session.value == com.mensaju.app.data.Session.Staff) container.ownConversationIds.add(id)
            openConversation.value = id
        }
        when (intent.action) {
            Intent.ACTION_SEND -> IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java)
                ?.let { shared(listOf(it)) }
            Intent.ACTION_SEND_MULTIPLE -> IntentCompat.getParcelableArrayListExtra(intent, Intent.EXTRA_STREAM, Uri::class.java)
                ?.let { shared(it) }
            Intent.ACTION_VIEW -> lifecycleScope.launch { container.staffAuth.handle(intent.data) }
        }
    }

    /**
     * Any app can share with this activity: only `content://` links are taken, the kind another app grants to
     * read. A `file://` one could point at the app's own private files and send them in a message, and
     * so could one of the app's own FileProvider (which this app reads without any grant).
     */
    private fun shared(uris: List<Uri>) {
        val readable = uris.filter { it.scheme == "content" && it.authority != "$packageName.files" }
        if (readable.isEmpty()) return
        lifecycleScope.launch { (application as MensajuApp).container.sharedMedia.emit(readable) }
    }

    fun consumeOpenConversation() {
        openConversation.value = null
    }

    companion object {
        val NEEDS_NOTIFICATION_PERMISSION = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
    }
}
