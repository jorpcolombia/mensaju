package com.mensaju.app.data

import android.content.Context
import androidx.core.content.edit
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Who uses the app on this phone. A customer holds the JWT our backend signed (30 days), kept encrypted
 * with a key of the Android Keystore ([TokenCipher]); a member of a team is signed in with Clerk, which
 * keeps its own session, so here only the choice is kept.
 */
sealed interface Session {
    data object SignedOut : Session
    data class Customer(val token: String) : Session
    data object Staff : Session
}

class SessionStore(context: Context, private val cipher: TokenCipher = TokenCipher()) {
    /** `session.xml`, left out of backups and device transfers (`res/xml/backup_rules.xml`, `data_extraction_rules.xml`). */
    private val prefs = context.getSharedPreferences("session", Context.MODE_PRIVATE)
    private val state = MutableStateFlow(read())
    val session: StateFlow<Session> = state.asStateFlow()

    private fun read(): Session = when (prefs.getString("mode", null)) {
        "customer" -> customerToken()?.let { Session.Customer(it) } ?: Session.SignedOut
        "staff" -> Session.Staff
        else -> Session.SignedOut
    }

    /**
     * The encrypted token; builds before it kept it in plain text (`token`), which is encrypted on this first
     * read so whoever was signed in stays signed in. One that can't be decrypted signs them out.
     */
    private fun customerToken(): String? {
        prefs.getString(KEY_SEALED, null)?.let { return cipher.decrypt(it) }
        val plain = prefs.getString(KEY_PLAIN, null) ?: return null
        store(plain)
        return plain
    }

    /** Encrypted; if this phone's Keystore fails, in plain text as before rather than signing them out. */
    private fun store(token: String) {
        val sealed = runCatching { cipher.encrypt(token) }
            .onFailure { android.util.Log.w("Session", "Keystore unavailable, token kept unencrypted") }
            .getOrNull()
        prefs.edit {
            if (sealed != null) {
                putString(KEY_SEALED, sealed)
                remove(KEY_PLAIN)
            } else {
                putString(KEY_PLAIN, token)
                remove(KEY_SEALED)
            }
        }
    }

    fun signInCustomer(token: String) {
        prefs.edit { putString("mode", "customer") }
        store(token)
        state.value = Session.Customer(token)
    }

    fun signInStaff() {
        prefs.edit { putString("mode", "staff"); remove(KEY_PLAIN); remove(KEY_SEALED) }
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

    private companion object {
        const val KEY_PLAIN = "token"
        const val KEY_SEALED = "tokenSealed"
    }
}
