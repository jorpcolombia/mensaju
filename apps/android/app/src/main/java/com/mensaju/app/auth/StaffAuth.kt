package com.mensaju.app.auth

import android.content.Context
import android.net.Uri
import com.clerk.api.Clerk
import com.clerk.api.auth.types.VerificationType
import com.clerk.api.network.model.error.ClerkErrorResponse
import com.clerk.api.network.serialization.ClerkResult
import com.clerk.api.network.serialization.errorMessage
import com.clerk.api.session.GetTokenOptions
import com.clerk.api.signin.SignIn
import com.clerk.api.signin.verifyCode
import com.clerk.api.signup.SignUp
import com.clerk.api.signup.sendEmailCode
import com.clerk.api.signup.verifyCode
import com.clerk.api.sso.OAuthProvider
import com.mensaju.app.BuildConfig
import kotlinx.coroutines.flow.StateFlow

/** Why Clerk said no, in its own words (already in English; the screen adds ours around it). */
class StaffAuthException(message: String, val code: String?) : Exception(message)

/**
 * Members of a team sign in with Clerk, the same app the web uses (`/login`): a code sent to their
 * email, or Google. The Clerk instance must have its Native API on (Dashboard → Native applications).
 */
class StaffAuth(context: Context) {
    val configured = BuildConfig.CLERK_PUBLISHABLE_KEY.isNotEmpty()

    init {
        if (configured) Clerk.initialize(context, BuildConfig.CLERK_PUBLISHABLE_KEY)
    }

    val isInitialized: StateFlow<Boolean> get() = Clerk.isInitialized
    val signedIn: Boolean get() = configured && Clerk.session != null

    private var pendingSignIn: SignIn? = null
    private var pendingSignUp: SignUp? = null

    /** Sends a code to the email; someone without an account gets one created. */
    suspend fun sendEmailCode(email: String) {
        pendingSignIn = null
        pendingSignUp = null
        when (val result = Clerk.auth.signInWithOtp { this.email = email }) {
            is ClerkResult.Success -> pendingSignIn = result.value
            is ClerkResult.Failure -> {
                val code = result.error?.errors?.firstOrNull()?.code
                if (code != "form_identifier_not_found") throw result.toException()
                val signUp = Clerk.auth.signUp { this.email = email }.orThrow()
                pendingSignUp = signUp.sendEmailCode().orThrow()
            }
        }
    }

    suspend fun verifyEmailCode(code: String) {
        pendingSignIn?.let { signIn ->
            val done = signIn.verifyCode(code).orThrow()
            if (done.status != SignIn.Status.COMPLETE) throw StaffAuthException("Sign-in not complete: ${done.status}", null)
            return
        }
        val signUp = pendingSignUp ?: throw StaffAuthException("No code was sent", null)
        val done = signUp.verifyCode(code, VerificationType.EMAIL).orThrow()
        if (done.status != SignUp.Status.COMPLETE) throw StaffAuthException("Sign-up not complete: ${done.status}", null)
    }

    /** A sign-in token made by Clerk's backend; only debug builds use it (MainActivity). */
    suspend fun signInWithTicket(ticket: String) {
        signOut() // Clerk refuses a second sign-in while one is open.
        val signIn = Clerk.auth.signInWithTicket(ticket).orThrow()
        if (signIn.status != SignIn.Status.COMPLETE) throw StaffAuthException("Sign-in not complete: ${signIn.status}", null)
    }

    suspend fun signInWithGoogle() {
        Clerk.auth.signInWithOAuth(OAuthProvider.GOOGLE).orThrow()
    }

    /** The redirect back from Google, in the browser, to the app. */
    suspend fun handle(uri: Uri?): Boolean = configured && uri != null && Clerk.auth.handle(uri)

    /** A session token for the API; Clerk keeps it fresh and caches it. */
    suspend fun token(): String? {
        if (!signedIn) return null
        return when (val result = Clerk.auth.getToken(GetTokenOptions())) {
            is ClerkResult.Success -> result.value
            is ClerkResult.Failure -> null
        }
    }

    suspend fun signOut() {
        if (signedIn) Clerk.auth.signOut(null)
    }
}

private fun <T : Any> ClerkResult<T, ClerkErrorResponse>.orThrow(): T = when (this) {
    is ClerkResult.Success -> value
    is ClerkResult.Failure -> throw toException()
}

private fun ClerkResult.Failure<ClerkErrorResponse>.toException() =
    StaffAuthException(errorMessage, error?.errors?.firstOrNull()?.code)
