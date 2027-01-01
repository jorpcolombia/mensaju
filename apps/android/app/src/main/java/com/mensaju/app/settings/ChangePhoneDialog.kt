package com.mensaju.app.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.mensaju.app.AppContainer
import com.mensaju.app.BuildConfig
import com.mensaju.app.R
import com.mensaju.app.auth.TurnstileDialog
import com.mensaju.app.data.AuthMethods
import com.mensaju.app.data.authMethods
import com.mensaju.app.data.OwnCustomer
import com.mensaju.app.data.Session
import com.mensaju.app.data.changeCustomerPhone
import com.mensaju.app.data.clerkCustomerSession
import com.mensaju.app.data.requestCode
import com.mensaju.app.ui.errorText
import kotlinx.coroutines.launch

/**
 * Moving to another phone, as in `/account` on the web (apps/web/components/ChangePhone.tsx): a code goes
 * to the new number and, once typed, it replaces the old one (`POST /customers/me/phone`). On the team side
 * it does so with their customer token; someone there without a phone yet confirms their first one instead
 * (`POST /auth/clerk` with the code, as `/conversations/phone` on the web), and their own conversations appear.
 */
@Composable
fun ChangePhoneDialog(container: AppContainer, onDone: (String?) -> Unit, onDismiss: () -> Unit) {
    val context = LocalContext.current
    val session by container.sessions.session.collectAsState()
    val team = session == Session.Staff
    val ownNow by container.ownCustomer.collectAsState()
    // Decided when the dialog opens: confirming a first phone makes them Ready, and that must not change its steps.
    val confirming = remember { team && ownNow !is OwnCustomer.Ready }
    val captchaError = stringResource(R.string.error_captcha)
    val scope = rememberCoroutineScope()
    var methods by remember { mutableStateOf<AuthMethods?>(null) }
    var phone by remember { mutableStateOf("") }
    var channel by remember { mutableStateOf("whatsapp") }
    var sentTo by remember { mutableStateOf<String?>(null) }
    var code by remember { mutableStateOf("") }
    var captchaPending by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        runCatching { container.api.authMethods() }
            .onSuccess {
                methods = it
                if (channel !in it.otpChannels) channel = it.otpChannels.firstOrNull() ?: "sms"
            }
            .onFailure { error = errorText(context, it) }
    }

    fun work(block: suspend () -> Unit) {
        if (busy) return
        busy = true
        error = null
        scope.launch {
            try {
                block()
            } catch (e: Exception) {
                error = errorText(context, e)
            } finally {
                busy = false
            }
        }
    }

    fun send(captchaToken: String?) = work {
        val number = phone.trim()
        container.api.requestCode(channel, number, captchaToken)
        sentTo = number
        code = ""
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(if (confirming) R.string.confirm_phone_title else R.string.change_phone_title)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                val to = sentTo
                if (to == null) {
                    Text(
                        stringResource(if (confirming) R.string.confirm_phone_explanation else R.string.change_phone_explanation),
                        style = MaterialTheme.typography.bodySmall,
                    )
                    OutlinedTextField(
                        value = phone,
                        onValueChange = { phone = it },
                        label = { Text(stringResource(if (confirming) R.string.phone else R.string.new_phone)) },
                        placeholder = { Text("+57 300 123 4567") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    val channels = methods?.otpChannels.orEmpty()
                    if (channels.size > 1) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            channels.forEach {
                                FilterChip(
                                    selected = channel == it,
                                    onClick = { channel = it },
                                    label = { Text(if (it == "sms") "SMS" else "WhatsApp") },
                                )
                            }
                        }
                    }
                } else {
                    Text(stringResource(R.string.code_sent_to, to))
                    OutlinedTextField(
                        value = code,
                        onValueChange = { code = it.filter(Char::isDigit).take(8) },
                        label = { Text(stringResource(R.string.code)) },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            val to = sentTo
            if (to == null) {
                TextButton(
                    enabled = !busy && phone.count { it.isDigit() } >= 7 && !methods?.otpChannels.isNullOrEmpty(),
                    onClick = { if (methods?.captchaSiteKey != null) captchaPending = true else send(null) },
                ) { Text(stringResource(R.string.send_code)) }
            } else {
                TextButton(
                    enabled = !busy && code.length >= 4,
                    onClick = {
                        work {
                            if (confirming) {
                                val session = container.api.clerkCustomerSession(to, code.trim())
                                container.ownCustomer.value = OwnCustomer.Ready(session.token, session.customer.id)
                                onDone(to)
                            } else {
                                onDone((if (team) container.ownApi else container.api).changeCustomerPhone(to, code.trim()))
                            }
                        }
                    },
                ) { Text(stringResource(R.string.confirm_phone)) }
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) } },
    )

    val siteKey = methods?.captchaSiteKey
    if (captchaPending && siteKey != null) {
        TurnstileDialog(siteKey, BuildConfig.BASE_URL) { token ->
            captchaPending = false
            if (token != null) send(token) else error = captchaError
        }
    }
}
