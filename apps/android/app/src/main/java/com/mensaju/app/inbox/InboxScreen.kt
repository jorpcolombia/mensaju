package com.mensaju.app.inbox

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Done
import androidx.compose.material.icons.filled.DoneAll
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.automirrored.filled.VolumeOff
import androidx.compose.material.icons.filled.PushPin
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Button
import androidx.compose.material3.Scaffold
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import com.mensaju.app.R
import com.mensaju.app.data.OwnCustomer
import com.mensaju.app.data.translatePreview
import com.mensaju.app.ui.Avatar
import com.mensaju.app.ui.appLanguage
import com.mensaju.app.ui.conversationTitle
import com.mensaju.app.ui.formatListTime
import com.mensaju.app.ui.theme.Mango
import com.mensaju.app.ui.theme.Tinta
import com.mensaju.app.ui.theme.Verde

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InboxScreen(
    vm: InboxViewModel,
    onOpen: (InboxRow) -> Unit,
    onNew: () -> Unit,
    onSettings: () -> Unit,
    /** On the team side without a phone: confirm one to see what organizations write to them. */
    onConfirmPhone: () -> Unit = {},
    /** Above the tabs: the "new version" notice, when there is one. */
    banner: @Composable () -> Unit = {},
) {
    val context = LocalContext.current
    var searching by rememberSaveable { mutableStateOf(false) }
    // Coming back from a thread or from the background: what changed meanwhile.
    var resumed by remember { mutableStateOf(false) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        if (resumed) vm.reload()
        resumed = true
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    if (searching) {
                        TextField(
                            value = vm.query,
                            onValueChange = vm::search,
                            placeholder = { Text(stringResource(R.string.search_conversations)) },
                            singleLine = true,
                            colors = TextFieldDefaults.colors(
                                focusedContainerColor = Color.Transparent,
                                unfocusedContainerColor = Color.Transparent,
                            ),
                            modifier = Modifier.fillMaxWidth(),
                        )
                    } else if (vm.staff) {
                        AccountMenu(vm)
                    } else {
                        Text(stringResource(R.string.app_name), fontWeight = FontWeight.Bold)
                    }
                },
                actions = {
                    if (vm.staff) {
                        IconButton(onClick = {
                            if (searching) vm.search("")
                            searching = !searching
                        }) {
                            Icon(if (searching) Icons.Default.Close else Icons.Default.Search, stringResource(R.string.search))
                        }
                    }
                    IconButton(onClick = onSettings) { Icon(Icons.Default.Settings, stringResource(R.string.settings)) }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.primary, titleContentColor = MaterialTheme.colorScheme.onPrimary, actionIconContentColor = MaterialTheme.colorScheme.onPrimary),
            )
        },
        floatingActionButton = {
            // The team writes from its accounts; without one, they write to an account as themselves.
            val writesAsTeam = vm.staff && vm.sendableAccounts.isNotEmpty()
            if (!vm.staff || writesAsTeam || vm.showOwn) {
                FloatingActionButton(onClick = onNew, containerColor = Mango, contentColor = Tinta) {
                    Icon(if (writesAsTeam) Icons.Default.Edit else Icons.AutoMirrored.Filled.Chat, stringResource(R.string.new_conversation))
                }
            }
        },
    ) { padding ->
        Column(Modifier.padding(padding).fillMaxSize()) {
            banner()
            InboxTabs(vm)
            vm.error?.let {
                Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(16.dp))
            }
            OwnCustomerNotice(vm, onConfirmPhone)
            PullToRefreshBox(
                isRefreshing = vm.loading,
                onRefresh = { if (vm.own is OwnCustomer.Failed) vm.retryOwn() else vm.reload() },
                modifier = Modifier.fillMaxSize(),
            ) {
                val listState = rememberLazyListState()
                val nearEnd by remember {
                    derivedStateOf {
                        val last = listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
                        last >= listState.layoutInfo.totalItemsCount - 5
                    }
                }
                LaunchedEffect(nearEnd) { if (nearEnd) vm.loadMore() }
                LazyColumn(state = listState, modifier = Modifier.fillMaxSize()) {
                    val rows = vm.rows
                    if (rows.isEmpty() && !vm.loading) {
                        item {
                            Text(
                                stringResource(
                                    when {
                                        vm.tab == InboxTab.Requests -> R.string.no_requests
                                        vm.tab == InboxTab.Archived -> R.string.no_archived
                                        vm.staff && (vm.readableAccounts.isNotEmpty() || !vm.showOwn) -> R.string.no_conversations_staff
                                        else -> R.string.no_conversations_customer
                                    },
                                ),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(24.dp),
                            )
                        }
                    }
                    items(rows, key = { it.key }) { row ->
                        ConversationRow(
                            row = row,
                            title = conversationTitle(context, row.conversation, !row.own),
                            typing = vm.typing[row.key],
                            vm = vm,
                            onOpen = {
                                vm.opened(row)
                                onOpen(row)
                            },
                        )
                        HorizontalDivider(Modifier.padding(start = 80.dp), color = MaterialTheme.colorScheme.outline.copy(alpha = 0.4f))
                    }
                }
            }
        }
    }
}

/** On the team side, why what organizations write to them isn't there, when it isn't. */
@Composable
private fun OwnCustomerNotice(vm: InboxViewModel, onConfirmPhone: () -> Unit) {
    if (!vm.staff || vm.tab != InboxTab.Chats || vm.query.isNotBlank() || vm.accountId != null) return
    when (val own = vm.own) {
        is OwnCustomer.NeedsPhone -> Text(
            stringResource(if (own.waiting) R.string.own_needs_phone_waiting else R.string.own_needs_phone),
            color = MaterialTheme.colorScheme.primary,
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.fillMaxWidth().clickable(onClick = onConfirmPhone).padding(16.dp),
        )
        OwnCustomer.Failed -> Text(
            stringResource(R.string.own_failed),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            style = MaterialTheme.typography.bodySmall,
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
        )
        else -> {}
    }
}

@Composable
private fun InboxTabs(vm: InboxViewModel) {
    val tabs = buildList {
        add(InboxTab.Chats)
        if (!vm.staff || vm.showOwn) add(InboxTab.Requests)
        add(InboxTab.Archived)
    }
    ScrollableTabRow(selectedTabIndex = tabs.indexOf(vm.tab).coerceAtLeast(0), edgePadding = 8.dp) {
        tabs.forEach { tab ->
            Tab(
                selected = vm.tab == tab,
                onClick = { vm.selectTab(tab) },
                text = {
                    Text(
                        when (tab) {
                            InboxTab.Chats -> stringResource(R.string.tab_chats)
                            InboxTab.Requests -> stringResource(R.string.tab_requests) + if (vm.requestCount > 0) " (${vm.requestCount})" else ""
                            InboxTab.Archived -> stringResource(R.string.tab_archived) + if (vm.archivedCount > 0) " (${vm.archivedCount})" else ""
                        },
                    )
                },
            )
        }
    }
}

@Composable
private fun AccountMenu(vm: InboxViewModel) {
    var open by remember { mutableStateOf(false) }
    val accounts = vm.readableAccounts
    val current = accounts.firstOrNull { it.id == vm.accountId }
    Box {
        Row(
            Modifier.combinedClickableCompat { open = true },
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text((current ?: accounts.singleOrNull())?.name ?: stringResource(R.string.all_accounts), fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (accounts.size > 1) Icon(Icons.Default.ArrowDropDown, null)
        }
        DropdownMenu(expanded = open && accounts.size > 1, onDismissRequest = { open = false }) {
            DropdownMenuItem(text = { Text(stringResource(R.string.all_accounts)) }, onClick = { open = false; vm.selectAccount(null) })
            accounts.forEach { account ->
                DropdownMenuItem(text = { Text(account.name) }, onClick = { open = false; vm.selectAccount(account.id) })
            }
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
private fun Modifier.combinedClickableCompat(onClick: () -> Unit) = this.combinedClickable(onClick = onClick)

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun ConversationRow(
    row: InboxRow,
    title: String,
    typing: String?,
    vm: InboxViewModel,
    onOpen: () -> Unit,
) {
    val conversation = row.conversation
    // On their own conversations they are the customer, whichever session.
    val staff = !row.own
    val context = LocalContext.current
    var menu by remember { mutableStateOf(false) }
    val unread = conversation.unreadCount > 0 || conversation.markedUnread
    Box {
        Row(
            Modifier
                .fillMaxWidth()
                .combinedClickable(onClick = onOpen, onLongClick = { menu = true })
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Avatar(title, if (staff) null else conversation.accountAvatarUrl)
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        title,
                        fontWeight = if (unread) FontWeight.Bold else FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f),
                    )
                    Text(
                        formatListTime(context, conversation.lastMessageAt),
                        style = MaterialTheme.typography.bodySmall,
                        color = if (unread) Verde else MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                if (staff && conversation.accountName != null && vm.accountId == null && vm.readableAccounts.size > 1) {
                    Text(conversation.accountName, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
                }
                if (!staff && vm.staff && vm.readableAccounts.isNotEmpty()) {
                    Text(stringResource(R.string.writes_to_you), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    val mine = conversation.lastMessage?.senderType == (if (staff) "agent" else "customer")
                    // A search result shows the message that matched, not the last one (whose ticks these are).
                    val matched = conversation.matchedText?.takeIf { it.isNotBlank() }
                    if (typing == null && matched == null && mine) {
                        Ticks(conversation.lastMessage!!.status)
                        Spacer(Modifier.width(4.dp))
                    }
                    Text(
                        when {
                            typing == "audio" -> stringResource(R.string.recording)
                            typing != null -> stringResource(R.string.typing)
                            matched != null -> matched
                            else -> translatePreview(conversation.lastMessagePreview.orEmpty(), appLanguage())
                        },
                        color = if (typing != null) Verde else MaterialTheme.colorScheme.onSurfaceVariant,
                        style = MaterialTheme.typography.bodyMedium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f),
                    )
                    if (conversation.muted) Icon(Icons.AutoMirrored.Filled.VolumeOff, stringResource(R.string.muted), Modifier.size(16.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (conversation.pinned) Icon(Icons.Default.PushPin, stringResource(R.string.pinned), Modifier.size(16.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (unread) {
                        Spacer(Modifier.width(6.dp))
                        Box(
                            Modifier.size(22.dp).background(Verde, CircleShape),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                if (conversation.unreadCount > 0) conversation.unreadCount.coerceAtMost(99).toString() else "",
                                color = Color.White,
                                style = MaterialTheme.typography.labelSmall,
                            )
                        }
                    }
                }
                if (!staff && vm.tab == InboxTab.Requests) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 8.dp)) {
                        if (!conversation.blocked) Button(onClick = { vm.accept(row) }) { Text(stringResource(R.string.accept)) }
                        OutlinedButton(onClick = { vm.toggleBlock(row) }) {
                            Text(stringResource(if (conversation.blocked) R.string.unblock else R.string.block))
                        }
                    }
                }
            }
        }
        DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
            DropdownMenuItem(text = { Text(stringResource(if (conversation.pinned) R.string.unpin else R.string.pin)) }, onClick = { menu = false; vm.togglePin(row) })
            DropdownMenuItem(text = { Text(stringResource(if (conversation.muted) R.string.unmute else R.string.mute)) }, onClick = { menu = false; vm.toggleMute(row) })
            DropdownMenuItem(text = { Text(stringResource(if (conversation.archived) R.string.unarchive else R.string.archive)) }, onClick = { menu = false; vm.toggleArchive(row) })
            if (!unread) DropdownMenuItem(text = { Text(stringResource(R.string.mark_unread)) }, onClick = { menu = false; vm.markUnread(row) })
        }
    }
}

@Composable
fun Ticks(status: String) {
    val read = status == "read"
    Icon(
        if (status == "sent") Icons.Default.Done else Icons.Default.DoneAll,
        contentDescription = when (status) {
            "read" -> stringResource(R.string.status_read)
            "delivered" -> stringResource(R.string.status_delivered)
            else -> stringResource(R.string.status_sent)
        },
        tint = if (read) Color(0xFF34B7F1) else MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.size(16.dp),
    )
}
