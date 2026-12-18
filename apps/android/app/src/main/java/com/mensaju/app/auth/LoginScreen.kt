package com.mensaju.app.auth

import android.content.Intent
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.net.toUri
import androidx.lifecycle.viewmodel.compose.viewModel
import com.mensaju.app.BuildConfig
import com.mensaju.app.R

@Composable
fun LoginScreen(staffAvailable: Boolean, vm: LoginViewModel = viewModel()) {
    val context = LocalContext.current
    Column(
        Modifier.fillMaxSize().systemBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Spacer(Modifier.height(24.dp))
        Image(
            painterResource(R.drawable.ic_launcher_foreground),
            contentDescription = null,
            modifier = Modifier.size(96.dp),
        )
        Text(stringResource(R.string.app_name), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        Text(
            stringResource(R.string.login_subtitle),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(24.dp))
        // One door for people and teams (apps/web/app/login): the phone first, then a QR from the web,
        // an email code or Google, which need Clerk.
        when {
            vm.qrWaiting -> QrWaiting(vm)
            vm.emailCodeSent -> EmailLogin(vm)
            else -> {
                PhoneLogin(vm)
                val choosing = vm.codeSentTo == null && vm.whatsAppLogin == null
                if (staffAvailable && choosing) {
                    Spacer(Modifier.height(20.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        HorizontalDivider(Modifier.weight(1f))
                        Text(
                            stringResource(R.string.login_other_ways),
                            Modifier.padding(horizontal = 8.dp),
                            style = MaterialTheme.typography.bodySmall,
                        )
                        HorizontalDivider(Modifier.weight(1f))
                    }
                    Spacer(Modifier.height(16.dp))
                    OutlinedButton(
                        onClick = { vm.scanQr(context) },
                        enabled = !vm.busy,
                        modifier = Modifier.fillMaxWidth(),
                    ) { Text(stringResource(R.string.login_with_qr)) }
                    Spacer(Modifier.height(8.dp))
                    EmailLogin(vm)
                }
            }
        }
        vm.error?.let {
            Spacer(Modifier.height(12.dp))
            Text(it, color = MaterialTheme.colorScheme.error, textAlign = TextAlign.Center)
        }
        if (vm.busy) {
            Spacer(Modifier.height(12.dp))
            CircularProgressIndicator()
        }
    }
    val siteKey = vm.methods?.captchaSiteKey
    if (vm.captchaPending && siteKey != null) {
        TurnstileDialog(siteKey, BuildConfig.BASE_URL, vm::onCaptcha)
    }
}

@Composable
private fun PhoneLogin(vm: LoginViewModel) {
    val context = LocalContext.current
    val methods = vm.methods
    val whatsAppLogin = vm.whatsAppLogin
    if (whatsAppLogin != null) {
        Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)) {
            Column(Modifier.padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(stringResource(R.string.whatsapp_login_instructions), textAlign = TextAlign.Center)
                Spacer(Modifier.height(12.dp))
                Text(whatsAppLogin.code, style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(12.dp))
                Button(onClick = { context.startActivity(Intent(Intent.ACTION_VIEW, whatsAppLogin.url.toUri())) }) {
                    Text(stringResource(R.string.open_whatsapp))
                }
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp)
                    Spacer(Modifier.size(8.dp))
                    Text(stringResource(R.string.whatsapp_login_waiting), style = MaterialTheme.typography.bodySmall)
                }
                TextButton(onClick = vm::cancelWhatsApp) { Text(stringResource(R.string.cancel)) }
            }
        }
        return
    }
    if (methods?.whatsappLogin == true) {
        Button(onClick = vm::startWhatsApp, enabled = !vm.busy, modifier = Modifier.fillMaxWidth()) {
            Text(stringResource(R.string.login_with_whatsapp))
        }
        Spacer(Modifier.height(16.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            HorizontalDivider(Modifier.weight(1f))
            Text(stringResource(R.string.or_get_a_code), Modifier.padding(horizontal = 8.dp), style = MaterialTheme.typography.bodySmall)
            HorizontalDivider(Modifier.weight(1f))
        }
        Spacer(Modifier.height(16.dp))
    }
    val sentTo = vm.codeSentTo
    if (sentTo == null) {
        OutlinedTextField(
            value = vm.phone,
            onValueChange = { vm.phone = it },
            label = { Text(stringResource(R.string.phone)) },
            placeholder = { Text("+57 300 123 4567") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
            modifier = Modifier.fillMaxWidth(),
        )
        val channels = methods?.otpChannels.orEmpty()
        if (channels.size > 1) {
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(stringResource(R.string.send_code_by), style = MaterialTheme.typography.bodySmall)
                channels.forEach { channel ->
                    FilterChip(
                        selected = vm.channel == channel,
                        onClick = { vm.channel = channel },
                        label = { Text(if (channel == "sms") "SMS" else "WhatsApp") },
                    )
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        OutlinedButton(
            onClick = vm::requestPhoneCode,
            enabled = !vm.busy && vm.phone.count { it.isDigit() } >= 7 && channels.isNotEmpty(),
            modifier = Modifier.fillMaxWidth(),
        ) { Text(stringResource(R.string.send_code)) }
    } else {
        Text(stringResource(R.string.code_sent_to, sentTo), textAlign = TextAlign.Center)
        Spacer(Modifier.height(8.dp))
        CodeField(vm.code, { vm.code = it })
        Spacer(Modifier.height(12.dp))
        Button(onClick = vm::verifyPhoneCode, enabled = !vm.busy && vm.code.length >= 4, modifier = Modifier.fillMaxWidth()) {
            Text(stringResource(R.string.enter))
        }
        TextButton(onClick = vm::changePhone) { Text(stringResource(R.string.change_number)) }
    }
}

@Composable
private fun QrWaiting(vm: LoginViewModel) {
    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)) {
        Column(Modifier.padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(stringResource(R.string.qr_confirm_on_web), textAlign = TextAlign.Center)
            Spacer(Modifier.height(12.dp))
            CircularProgressIndicator(Modifier.size(24.dp), strokeWidth = 2.dp)
            TextButton(onClick = vm::cancelQr) { Text(stringResource(R.string.cancel)) }
        }
    }
}

@Composable
private fun EmailLogin(vm: LoginViewModel) {
    if (!vm.emailCodeSent) {
        OutlinedTextField(
            value = vm.email,
            onValueChange = { vm.email = it },
            label = { Text(stringResource(R.string.email)) },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(12.dp))
        Button(onClick = vm::sendEmailCode, enabled = !vm.busy && "@" in vm.email, modifier = Modifier.fillMaxWidth()) {
            Text(stringResource(R.string.send_code))
        }
        Spacer(Modifier.height(8.dp))
        OutlinedButton(
            onClick = vm::signInWithGoogle,
            enabled = !vm.busy,
            shape = RoundedCornerShape(24.dp),
            modifier = Modifier.fillMaxWidth(),
        ) { Text(stringResource(R.string.login_with_google)) }
    } else {
        Text(stringResource(R.string.code_sent_to, vm.email.trim()), textAlign = TextAlign.Center)
        Spacer(Modifier.height(8.dp))
        CodeField(vm.emailCode, { vm.emailCode = it })
        Spacer(Modifier.height(12.dp))
        Button(onClick = vm::verifyEmailCode, enabled = !vm.busy && vm.emailCode.length >= 6, modifier = Modifier.fillMaxWidth()) {
            Text(stringResource(R.string.enter))
        }
        TextButton(onClick = vm::changeEmail) { Text(stringResource(R.string.change_email)) }
    }
}

@Composable
private fun CodeField(value: String, onChange: (String) -> Unit) {
    OutlinedTextField(
        value = value,
        onValueChange = { onChange(it.filter(Char::isDigit).take(8)) },
        label = { Text(stringResource(R.string.code)) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
        modifier = Modifier.fillMaxWidth(),
    )
}
