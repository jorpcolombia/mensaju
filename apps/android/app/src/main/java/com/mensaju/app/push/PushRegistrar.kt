package com.mensaju.app.push

import android.util.Log
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.mensaju.app.BuildConfig
import com.mensaju.app.data.Api
import com.mensaju.app.data.Session
import com.mensaju.app.data.SessionStore
import com.mensaju.app.data.registerDevice
import com.mensaju.app.data.unregisterDevice
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Ties this phone's Firebase token to whoever is signed in (`POST /devices/register`), so the server
 * can notify them with the app closed. Builds without google-services.json have no Firebase and skip it.
 */
class PushRegistrar(
    private val api: Api,
    private val sessions: SessionStore,
    private val firebaseReady: () -> Boolean,
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    /** Whether notifications with the app closed are possible in this build. */
    val available: Boolean get() = BuildConfig.HAS_FIREBASE && firebaseReady()

    fun register() {
        if (!available) return
        scope.launch {
            runCatching {
                val token = FirebaseMessaging.getInstance().token.await()
                send(token)
            }.onFailure { Log.w(TAG, "Could not register for push", it) }
        }
    }

    fun onNewToken(token: String) {
        if (sessions.session.value == Session.SignedOut) return
        scope.launch { runCatching { send(token) } }
    }

    private suspend fun send(token: String) {
        api.registerDevice(token)
        sessions.pushToken = token
    }

    /**
     * Before signing out, while the session can still prove whose token it is. That call fails when the
     * session already expired (a 401 signs out), so the token is also deleted in Firebase: the server's
     * next push to it fails and it forgets it, and this phone stops getting the old session's messages.
     */
    suspend fun unregister() {
        sessions.pushToken?.let { token -> runCatching { api.unregisterDevice(token) } }
        sessions.pushToken = null
        if (!available) return
        runCatching { withTimeoutOrNull(10_000) { FirebaseMessaging.getInstance().deleteToken().await() } }
            .onFailure { Log.w(TAG, "Could not delete the push token", it) }
    }

    private companion object {
        const val TAG = "Push"
    }
}

fun firebaseConfigured(context: android.content.Context): Boolean =
    FirebaseApp.getApps(context).isNotEmpty()
