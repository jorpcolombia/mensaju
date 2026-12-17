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

    /** Before signing out, while the session can still prove whose token it is. */
    suspend fun unregister() {
        val token = sessions.pushToken ?: return
        runCatching { api.unregisterDevice(token) }
        sessions.pushToken = null
    }

    private companion object {
        const val TAG = "Push"
    }
}

fun firebaseConfigured(context: android.content.Context): Boolean =
    FirebaseApp.getApps(context).isNotEmpty()
