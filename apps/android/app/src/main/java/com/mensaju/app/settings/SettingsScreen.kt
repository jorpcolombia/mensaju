package com.mensaju.app.settings

import android.content.Intent
import android.provider.Settings
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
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
import androidx.compose.ui.unit.dp
import androidx.core.net.toUri
import com.mensaju.app.AppContainer
import com.mensaju.app.BuildConfig
import com.mensaju.app.R
import com.mensaju.app.data.MeResponse
import com.mensaju.app.data.OwnCustomer
import com.mensaju.app.data.customerPhone
import com.mensaju.app.data.Session
import com.mensaju.app.data.me
import kotlinx.coroutines.launch

/**
 * Who is signed in, notifications and signing out. What the app doesn't do yet (the organization
 * panel, the account's settings) opens in the web.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(container: AppContainer, onBack: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val staff = container.sessions.session.collectAsState().value == Session.Staff
    var me by remember { mutableStateOf<MeResponse?>(null) }
    var confirmSignOut by remember { mutableStateOf(false) }
    var phone by remember { mutableStateOf<String?>(null) }
    var changingPhone by remember { mutableStateOf(false) }
    // On the team side, their phone as a customer: what organizations write to it shows in their inbox.
    val own by container.ownCustomer.collectAsState()
    LaunchedEffect(Unit) {
        if (staff) runCatching { container.api.me() }.onSuccess { me = it }
        else runCatching { container.api.customerPhone() }.onSuccess { phone = it }
    }
    LaunchedEffect(own) {
        if (staff && own is OwnCustomer.Ready) runCatching { container.ownApi.customerPhone() }.onSuccess { phone = it }
    }
    val needsPhone = staff && own is OwnCustomer.NeedsPhone

    fun open(path: String) = runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, "${BuildConfig.BASE_URL}$path".toUri())) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.settings)) },
                navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, stringResource(R.string.back)) } },
            )
        },
    ) { padding ->
        Column(Modifier.padding(padding).fillMaxSize()) {
            ListItem(
                headlineContent = { Text(me?.user?.displayName ?: stringResource(if (staff) R.string.team_member else R.string.customer)) },
                supportingContent = {
                    Text(stringResource(if (staff) R.string.signed_in_as_team else R.string.signed_in_with_phone))
                },
            )
            if (!staff || own is OwnCustomer.Ready || needsPhone) {
                ListItem(
                    leadingContent = { Icon(Icons.Default.Phone, null) },
                    headlineContent = { Text(phone ?: stringResource(R.string.no_phone)) },
                    supportingContent = { Text(stringResource(if (needsPhone) R.string.confirm_phone_title else R.string.change_phone_title)) },
                    modifier = Modifier.clickable { changingPhone = true },
                )
            }
            HorizontalDivider()
            ListItem(
                leadingContent = { Icon(Icons.Default.Notifications, null) },
                headlineContent = { Text(stringResource(R.string.notifications)) },
                supportingContent = {
                    Text(
                        stringResource(
                            when {
                                !container.notifier.canNotify() -> R.string.notifications_off
                                container.push.available -> R.string.notifications_on
                                else -> R.string.notifications_app_open_only
                            },
                        ),
                    )
                },
                modifier = Modifier.clickable {
                    context.startActivity(
                        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName),
                    )
                },
            )
            if (staff) {
                ListItem(
                    leadingContent = { Icon(Icons.AutoMirrored.Filled.OpenInNew, null) },
                    headlineContent = { Text(stringResource(R.string.open_panel)) },
                    supportingContent = { Text(stringResource(R.string.open_panel_explanation)) },
                    modifier = Modifier.clickable { open("/panel") },
                )
            } else {
                ListItem(
                    leadingContent = { Icon(Icons.AutoMirrored.Filled.OpenInNew, null) },
                    headlineContent = { Text(stringResource(R.string.my_data)) },
                    supportingContent = { Text(stringResource(R.string.my_data_explanation)) },
                    modifier = Modifier.clickable { open("/account") },
                )
            }
            HorizontalDivider()
            ListItem(
                leadingContent = { Icon(Icons.AutoMirrored.Filled.Logout, null, tint = MaterialTheme.colorScheme.error) },
                headlineContent = { Text(stringResource(R.string.sign_out), color = MaterialTheme.colorScheme.error) },
                modifier = Modifier.clickable { confirmSignOut = true },
            )
            Text(
                "${stringResource(R.string.app_name)} ${BuildConfig.VERSION_NAME} · ${BuildConfig.BASE_URL.removePrefix("https://")}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(16.dp),
            )
        }
    }
    if (changingPhone) {
        ChangePhoneDialog(
            container,
            onDone = {
                phone = it
                changingPhone = false
            },
            onDismiss = { changingPhone = false },
        )
    }
    if (confirmSignOut) {
        AlertDialog(
            onDismissRequest = { confirmSignOut = false },
            text = { Text(stringResource(R.string.sign_out_confirm)) },
            confirmButton = { TextButton(onClick = { confirmSignOut = false; scope.launch { container.signOut() } }) { Text(stringResource(R.string.sign_out)) } },
            dismissButton = { TextButton(onClick = { confirmSignOut = false }) { Text(stringResource(R.string.cancel)) } },
        )
    }
}
