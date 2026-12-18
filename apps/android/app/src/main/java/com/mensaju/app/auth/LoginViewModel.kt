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
import com.mensaju.app.data.CustomerSession
import com.mensaju.app.data.WhatsAppLogin
import com.mensaju.app.data.authMethods
import com.mensaju.app.data.finishWhatsAppLogin
import com.mensaju.app.data.qrLoginStatus
import com.mensaju.app.data.scanQrLogin
import com.mensaju.app.data.requestCode
import com.mensaju.app.data.startWhatsAppLogin
import com.mensaju.app.data.verifyCode
import com.mensaju.app.data.whatsAppLoginReady
import com.mensaju.app.ui.errorText
import android.content.Context
import android.os.Build
import android.provider.Settings
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * The one door of `/login`, as in apps/web/components/CustomerLogin.tsx, the same for people and teams:
 * their phone (a code by SMS or WhatsApp, or writing to Mensaju's WhatsApp), a code to their email,
 * Google, or the QR the web shows in `/account`. Whichever way, they end up signed in to Clerk when the
 * server allows it, and `AppContainer.enterWithClerk` chooses the team side or their own messages.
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

    /** The QR was scanned: waiting for the web to let this phone in. */
    var qrWaiting by mutableStateOf(false); private set
    private var qrPolling: Job? = null

    // Email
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
        enterWithPhone(api.verifyCode(codeSentTo ?: phone.trim(), code.trim()))
    }

    /** With the server's ticket they are signed in to Clerk too; without it, or if Clerk refuses it, as before. */
    private suspend fun enterWithPhone(session: CustomerSession) {
        val ticket = session.signInTicket
        val staffAuth = container.staffAuth
        if (ticket != null && staffAuth.configured && runCatching { staffAuth.signInWithTicket(ticket) }.isSuccess) {
            try {
                container.enterWithClerk(session.token)
                return
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                runCatching { staffAuth.signOut() }
            }
        }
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
                        enterWithPhone(api.finishWhatsAppLogin(login.id))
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
        container.enterWithClerk()
    }

    fun changeEmail() {
        emailCodeSent = false
        emailCode = ""
        error = null
    }

    fun signInWithGoogle() = run {
        container.staffAuth.signInWithGoogle()
        if (container.staffAuth.signedIn) container.enterWithClerk()
    }

    /**
     * Scans the QR the web shows in `/account` (Google Play services opens the camera, so no permission is
     * asked), tells the server, and waits until the person lets this phone in from the web.
     */
    fun scanQr(context: Context) {
        if (busy) return
        error = null
        viewModelScope.launch {
            val scanner = GmsBarcodeScanning.getClient(
                context,
                GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build(),
            )
            val raw = try {
                scanner.startScan().await().rawValue
            } catch (e: CancellationException) {
                return@launch // They closed the camera.
            } catch (e: Exception) {
                error = getApplication<android.app.Application>().getString(com.mensaju.app.R.string.qr_scanner_unavailable)
                return@launch
            }
            val secret = qrSecret(raw)
            if (secret == null) {
                error = getApplication<android.app.Application>().getString(com.mensaju.app.R.string.qr_not_ours)
                return@launch
            }
            run {
                api.scanQrLogin(secret, deviceName(context))
                qrWaiting = true
                waitForQrApproval(secret)
            }
        }
    }

    private fun waitForQrApproval(secret: String) {
        qrPolling?.cancel()
        qrPolling = viewModelScope.launch {
            try {
                while (true) {
                    delay(2_000)
                    val status = api.qrLoginStatus(secret)
                    if (status.state == "rejected") {
                        error = getApplication<android.app.Application>().getString(com.mensaju.app.R.string.qr_rejected)
                        break
                    }
                    val ticket = status.signInTicket ?: continue
                    container.staffAuth.signInWithTicket(ticket)
                    container.enterWithClerk()
                    break
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                error = errorText(getApplication(), e)
            } finally {
                qrWaiting = false
            }
        }
    }

    fun cancelQr() {
        qrPolling?.cancel()
        qrWaiting = false
    }

    override fun onCleared() {
        polling?.cancel()
        qrPolling?.cancel()
    }
}

/** The secret in a QR of ours: what follows `#` in `<site>/qr#<secret>`. */
internal fun qrSecret(raw: String?): String? {
    val match = Regex("""^https?://[^/#?]+/qr#([A-Za-z0-9_-]{43})$""").find(raw?.trim().orEmpty()) ?: return null
    return match.groupValues[1]
}

/** What the web shows when it asks whether to let this phone in: the name its owner gave it, or its model. */
private fun deviceName(context: Context): String =
    Settings.Global.getString(context.contentResolver, Settings.Global.DEVICE_NAME)?.takeIf { it.isNotBlank() }
        ?: listOf(Build.MANUFACTURER.replaceFirstChar { it.uppercase() }, Build.MODEL).distinct().joinToString(" ")
