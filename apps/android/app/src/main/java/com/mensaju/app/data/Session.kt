package com.mensaju.app.data

import android.content.Context
import androidx.core.content.edit
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Who uses the app on this phone. A customer holds the JWT our backend signed (30 days); a member of
 * a team is signed in with Clerk, which keeps its own session, so here only the choice is kept.
 */
sealed interface Session {
    data object SignedOut : Session
    data class Customer(val token: String) : Session
    data object Staff : Session
}

class SessionStore(context: Context) {
    private val prefs = context.getSharedPreferences("session", Context.MODE_PRIVATE)
    private val state = MutableStateFlow(read())
    val session: StateFlow<Session> = state.asStateFlow()

    private fun read(): Session = when (prefs.getString("mode", null)) {
        "customer" -> prefs.getString("token", null)?.let { Session.Customer(it) } ?: Session.SignedOut
        "staff" -> Session.Staff
        else -> Session.SignedOut
    }

    fun signInCustomer(token: String) {
        prefs.edit { putString("mode", "customer"); putString("token", token) }
        state.value = Session.Customer(token)
    }

    fun signInStaff() {
        prefs.edit { putString("mode", "staff"); remove("token") }
        state.value = Session.Staff
    }

    fun clear() {
        prefs.edit { clear() }
        state.value = Session.SignedOut
    }

    /** The push token this phone registered, to unregister it when signing out. */
    var pushToken: String?
        get() = prefs.getString("pushToken", null)
        set(value) = prefs.edit { putString("pushToken", value) }
}
