package com.mensaju.app.auth

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.mensaju.app.MensajuApp
import com.mensaju.app.data.ApiException
import com.mensaju.app.data.AuthMethods
import com.mensaju.app.data.WhatsAppLogin
import com.mensaju.app.data.authMethods
import com.mensaju.app.data.finishWhatsAppLogin
import com.mensaju.app.data.requestCode
import com.mensaju.app.data.startWhatsAppLogin
import com.mensaju.app.data.verifyCode
import com.mensaju.app.data.whatsAppLoginReady
import com.mensaju.app.ui.errorText
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * The one door of `/login`, as in apps/web/components/CustomerLogin.tsx: a customer enters with their
 * phone (a code by SMS or WhatsApp, or writing to Mensaju's WhatsApp) and gets our JWT; a member of a
 * team enters with Clerk (a code to their email, or Google).
 */
class LoginViewModel(application: Application) : AndroidViewModel(application) {
    private val container = (application as MensajuApp).container
    private val api = container.api

    var methods by mutableStateOf<AuthMethods?>(null); private set
    var busy by mutableStateOf(false); private set
    var error by mutableStateOf<String?>(null); private set

    // Phone
    var phone by mutableStateOf("")
    var channel by mutableStateOf("whatsapp")
    var codeSentTo by mutableStateOf<String?>(null); private set
    var code by mutableStateOf("")
    /** The Turnstile check is on screen, waiting to give a token. */
    var captchaPending by mutableStateOf(false); private set
    var whatsAppLogin by mutableStateOf<WhatsAppLogin?>(null); private set
    private var polling: Job? = null

    // Email (team)
    var email by mutableStateOf("")
    var emailCodeSent by mutableStateOf(false); private set
    var emailCode by mutableStateOf("")

    init {
        loadMethods()
    }

    fun loadMethods() = viewModelScope.launch {
        runCatching { api.authMethods() }
            .onSuccess {
                methods = it
                if (channel !in it.otpChannels) channel = it.otpChannels.firstOrNull() ?: "sms"
            }
            .onFailure { error = errorText(getApplication(), it) }
    }

    private fun run(block: suspend () -> Unit) {
        if (busy) return
        busy = true
        error = null
        viewModelScope.launch {
            try {
                block()
            } catch (e: Exception) {
                error = errorText(getApplication(), e)
            } finally {
                busy = false
            }
        }
    }

    /** Asks for the code; with a Turnstile key, the check on screen comes first. */
    fun requestPhoneCode() {
        if (methods?.captchaSiteKey != null) {
            error = null
            captchaPending = true
        } else {
            sendPhoneCode(null)
        }
    }

    fun onCaptcha(token: String?) {
        captchaPending = false
        if (token != null) sendPhoneCode(token) else error = errorText(getApplication(), ApiException(400, "captcha_failed"))
    }

    private fun sendPhoneCode(captchaToken: String?) = run {
        val number = phone.trim()
        api.requestCode(channel, number, captchaToken)
        codeSentTo = number
        code = ""
    }

    fun verifyPhoneCode() = run {
        val session = api.verifyCode(codeSentTo ?: phone.trim(), code.trim())
        container.sessions.signInCustomer(session.token)
    }

    fun changePhone() {
        codeSentTo = null
        code = ""
        error = null
    }

    /** Signing in by writing a code to Mensaju's WhatsApp, which then lets this phone in. */
    fun startWhatsApp() = run {
        val login = api.startWhatsAppLogin()
        whatsAppLogin = login
        polling?.cancel()
        polling = viewModelScope.launch {
            try {
                while (true) {
                    delay(2_000)
                    if (api.whatsAppLoginReady(login.id)) {
                        val session = api.finishWhatsAppLogin(login.id)
                        container.sessions.signInCustomer(session.token)
                        break
                    }
                }
            } catch (e: Exception) {
                error = errorText(getApplication(), e)
                whatsAppLogin = null
            }
        }
    }

    fun cancelWhatsApp() {
        polling?.cancel()
        whatsAppLogin = null
    }

    fun sendEmailCode() = run {
        container.staffAuth.sendEmailCode(email.trim())
        emailCodeSent = true
        emailCode = ""
    }

    fun verifyEmailCode() = run {
        container.staffAuth.verifyEmailCode(emailCode.trim())
        container.sessions.signInStaff()
    }

    fun changeEmail() {
        emailCodeSent = false
        emailCode = ""
        error = null
    }

    fun signInWithGoogle() = run {
        container.staffAuth.signInWithGoogle()
        if (container.staffAuth.signedIn) container.sessions.signInStaff()
    }

    override fun onCleared() {
        polling?.cancel()
    }
}
