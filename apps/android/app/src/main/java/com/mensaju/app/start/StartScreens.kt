package com.mensaju.app.start

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.mensaju.app.AppContainer
import com.mensaju.app.R
import com.mensaju.app.data.CustomerRef
import com.mensaju.app.data.DirectoryEntry
import com.mensaju.app.data.MyAccount
import com.mensaju.app.data.SendMessageRequest
import com.mensaju.app.data.directory
import com.mensaju.app.data.send
import com.mensaju.app.data.startConversation
import com.mensaju.app.ui.Avatar
import com.mensaju.app.ui.errorText
import java.util.UUID
import kotlinx.coroutines.launch

/**
 * A customer chooses a verified account to write to (the directory of the web's inbox). On the team side
 * they write as themselves, with their customer token.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DirectoryScreen(container: AppContainer, onBack: () -> Unit, onOpen: (String) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var accounts by remember { mutableStateOf<List<DirectoryEntry>?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var filter by rememberSaveable { mutableStateOf("") }
    val session by container.sessions.session.collectAsState()
    val api = if (session == com.mensaju.app.data.Session.Staff) container.ownApi else container.api
    LaunchedEffect(Unit) {
        runCatching { api.directory() }
            .onSuccess { accounts = it }
            .onFailure { error = errorText(context, it) }
    }
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.directory_title)) },
                navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, stringResource(R.string.back)) } },
            )
        },
    ) { padding ->
        Column(Modifier.padding(padding).fillMaxSize()) {
            OutlinedTextField(
                value = filter,
                onValueChange = { filter = it },
                placeholder = { Text(stringResource(R.string.search_accounts)) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth().padding(16.dp),
            )
            error?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(16.dp)) }
            val list = accounts
            if (list == null && error == null) {
                CircularProgressIndicator(Modifier.padding(24.dp).align(Alignment.CenterHorizontally))
            }
            LazyColumn {
                items(list.orEmpty().filter { filter.isBlank() || it.name.contains(filter.trim(), ignoreCase = true) }, key = { it.id }) { account ->
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable {
                                scope.launch {
                                    runCatching { api.startConversation(account.id) }
                                        .onSuccess { onOpen(it.id) }
                                        .onFailure { error = errorText(context, it) }
                                }
                            }
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Avatar(account.name, account.avatarUrl)
                        Spacer(Modifier.width(16.dp))
                        Column {
                            Text(account.name, fontWeight = FontWeight.SemiBold)
                            account.description?.let {
                                Text(it, style = MaterialTheme.typography.bodySmall, maxLines = 2, overflow = TextOverflow.Ellipsis, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                }
            }
        }
    }
}

/**
 * A member of a team writes to a customer by phone or email (`POST /messages` with `customer`), which
 * finds or creates the conversation, as the web's "Nueva conversación".
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NewConversationScreen(
    container: AppContainer,
    accounts: List<MyAccount>,
    preselected: String?,
    onBack: () -> Unit,
    onOpen: (String) -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var accountId by rememberSaveable { mutableStateOf(preselected?.takeIf { id -> accounts.any { it.id == id } } ?: accounts.firstOrNull()?.id) }
    var type by rememberSaveable { mutableStateOf("phone") }
    var value by rememberSaveable { mutableStateOf("") }
    var name by rememberSaveable { mutableStateOf("") }
    var text by rememberSaveable { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var menu by remember { mutableStateOf(false) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.new_conversation)) },
                navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, stringResource(R.string.back)) } },
            )
        },
    ) { padding ->
        Column(
            Modifier.padding(padding).imePadding().padding(16.dp).fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (accounts.size > 1) {
                Box {
                    OutlinedButton(onClick = { menu = true }, modifier = Modifier.fillMaxWidth()) {
                        Text(
                            stringResource(R.string.from_account) + ": " + accounts.firstOrNull { it.id == accountId }?.name.orEmpty(),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                        accounts.forEach { account ->
                            DropdownMenuItem(text = { Text(account.name) }, onClick = { accountId = account.id; menu = false })
                        }
                    }
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(type == "phone", onClick = { type = "phone" }, label = { Text(stringResource(R.string.phone)) })
                FilterChip(type == "email", onClick = { type = "email" }, label = { Text(stringResource(R.string.email)) })
            }
            OutlinedTextField(
                value = value,
                onValueChange = { value = it },
                label = { Text(stringResource(if (type == "phone") R.string.phone else R.string.email)) },
                placeholder = { if (type == "phone") Text("+57 300 123 4567") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = if (type == "phone") KeyboardType.Phone else KeyboardType.Email),
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text(stringResource(R.string.customer_name_optional)) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = text,
                onValueChange = { text = it },
                label = { Text(stringResource(R.string.message)) },
                minLines = 3,
                modifier = Modifier.fillMaxWidth(),
            )
            error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            Button(
                enabled = !busy && accountId != null && value.isNotBlank() && text.isNotBlank(),
                onClick = {
                    busy = true
                    error = null
                    scope.launch {
                        runCatching {
                            container.api.send(
                                SendMessageRequest(
                                    accountId = accountId,
                                    customer = CustomerRef(type, value.trim(), name.trim().ifEmpty { null }),
                                    text = text.trim(),
                                    clientId = UUID.randomUUID().toString(),
                                ),
                            )
                        }.onSuccess { onOpen(it.conversationId) }
                            .onFailure { error = errorText(context, it) }
                        busy = false
                    }
                },
                modifier = Modifier.fillMaxWidth(),
            ) { Text(stringResource(R.string.send)) }
        }
    }
}
