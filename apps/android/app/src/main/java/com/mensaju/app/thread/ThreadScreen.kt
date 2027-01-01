package com.mensaju.app.thread

import android.content.ClipData
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.AttachFile
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContactPage
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.EmojiEmotions
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import coil3.compose.AsyncImage
import com.mensaju.app.R
import com.mensaju.app.data.Message
import com.mensaju.app.data.messagePreview
import com.mensaju.app.media.DOCUMENT_PICKER_TYPES
import com.mensaju.app.ui.Avatar
import com.mensaju.app.ui.appLanguage
import com.mensaju.app.ui.conversationTitle
import com.mensaju.app.ui.formatDay
import com.mensaju.app.ui.parseInstant
import com.mensaju.app.ui.theme.Mango
import com.mensaju.app.ui.theme.PetroleoClaro
import com.mensaju.app.ui.theme.Petroleo
import com.mensaju.app.ui.theme.Tinta
import java.time.ZoneId
import kotlinx.coroutines.launch

// EDIT_WINDOW_MS and DELETE_WINDOW_MS of packages/shared-types/src/limits.ts (androidParity.test.ts checks them).
private const val EDIT_WINDOW_MS = 15 * 60 * 1000L
private const val DELETE_WINDOW_MS = 48 * 60 * 60 * 1000L
private val QUICK_REACTIONS = listOf("👍", "❤️", "😂", "😮", "😢", "🙏")

/** One row of the thread, newest first (the list is drawn from the bottom). */
private sealed interface Row {
    val key: String
    data class Day(val label: String) : Row { override val key = "day-$label" }
    data class Sent(val message: Message) : Row { override val key = message.id }
    data class Out(val item: Pending) : Row { override val key = item.clientId }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ThreadScreen(vm: ThreadViewModel, onBack: () -> Unit, onOpenMedia: (type: String, url: String) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val conversation = vm.conversation

    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { vm.setVisible(true) }
    LifecycleEventEffect(Lifecycle.Event.ON_PAUSE) { vm.setVisible(false) }

    var selected by remember { mutableStateOf<Message?>(null) }
    var menu by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf(false) }

    val title = conversation?.let { conversationTitle(context, it, vm.staff) } ?: ""
    val language = appLanguage()

    val rows = remember(vm.messages.toList(), vm.pending.toList()) {
        buildList<Row> {
            vm.pending.asReversed().forEach { add(Row.Out(it)) }
            val zone = ZoneId.systemDefault()
            var currentDay: java.time.LocalDate? = null
            vm.messages.asReversed().forEach { message ->
                val day = parseInstant(message.createdAt)?.atZone(zone)?.toLocalDate()
                if (currentDay != null && day != currentDay) add(Row.Day(formatDay(context, currentDay!!)))
                currentDay = day
                add(Row.Sent(message))
            }
            currentDay?.let { add(Row.Day(formatDay(context, it))) }
        }
    }

    val listState = rememberLazyListState()
    LaunchedEffect(vm.pending.size, vm.messages.lastOrNull()?.id) {
        if (listState.firstVisibleItemIndex <= 2) listState.animateScrollToItem(0)
    }
    LaunchedEffect(listState.firstVisibleItemIndex, rows.size) {
        val last = listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
        if (vm.hasOlder && last >= rows.size - 5) vm.loadOlder()
    }

    val actions = remember {
        BubbleActions(
            onLongPress = { selected = it },
            onOpenMedia = onOpenMedia,
            onOpenViewOnce = { message -> scope.launch { vm.openViewOnce(message)?.let { (type, url) -> onOpenMedia(type, url) } } },
            onVote = vm::vote,
            onAnswer = vm::answer,
            resolveUrl = vm::resolveUrl,
        )
    }

    Scaffold(
        topBar = {
            TopAppBar(
                navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, stringResource(R.string.back)) } },
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        // The bar is the avatar's own colour: a lighter circle keeps it visible.
                        Avatar(title, if (vm.staff) null else conversation?.accountAvatarUrl, size = 38.dp, background = PetroleoClaro)
                        Spacer(Modifier.width(10.dp))
                        Column {
                            Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleMedium)
                            val status = when {
                                vm.peerTyping == "audio" -> stringResource(R.string.recording)
                                vm.peerTyping != null -> stringResource(R.string.typing)
                                vm.peerOnline -> stringResource(R.string.online)
                                vm.staff && conversation?.accountName != null -> conversation.accountName
                                else -> null
                            }
                            status?.let { Text(it, style = MaterialTheme.typography.bodySmall, maxLines = 1) }
                        }
                    }
                },
                actions = {
                    IconButton(onClick = { menu = true }) { Icon(Icons.Default.MoreVert, stringResource(R.string.more)) }
                    DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                        DropdownMenuItem(
                            text = { Text(stringResource(if (conversation?.muted == true) R.string.unmute else R.string.mute)) },
                            onClick = { menu = false; vm.toggleMute() },
                        )
                        if (vm.staff) {
                            DropdownMenuItem(text = { Text(stringResource(R.string.rename_customer)) }, onClick = { menu = false; renaming = true })
                        } else {
                            DropdownMenuItem(
                                text = { Text(stringResource(if (conversation?.blocked == true) R.string.unblock else R.string.block)) },
                                onClick = { menu = false; vm.toggleBlock() },
                            )
                        }
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.primary,
                    titleContentColor = MaterialTheme.colorScheme.onPrimary,
                    navigationIconContentColor = MaterialTheme.colorScheme.onPrimary,
                    actionIconContentColor = MaterialTheme.colorScheme.onPrimary,
                ),
            )
        },
    ) { padding ->
        // consumeWindowInsets: the bar's inset is already in `padding`, so the keyboard's isn't added twice.
        Column(Modifier.padding(padding).consumeWindowInsets(padding).fillMaxSize().background(MaterialTheme.colorScheme.surfaceVariant).imePadding()) {
            if (!vm.staff && conversation?.requestPending == true && !conversation.blocked) {
                RequestBanner(onAccept = vm::accept, onBlock = vm::toggleBlock)
            }
            vm.error?.let { message ->
                Surface(color = MaterialTheme.colorScheme.errorContainer, modifier = Modifier.fillMaxWidth().clickable { vm.error = null }) {
                    Text(message, Modifier.padding(12.dp), color = MaterialTheme.colorScheme.onErrorContainer)
                }
            }
            Box(Modifier.weight(1f)) {
                if (vm.loading && vm.messages.isEmpty()) {
                    CircularProgressIndicator(Modifier.align(Alignment.Center))
                }
                LazyColumn(state = listState, reverseLayout = true, modifier = Modifier.fillMaxSize(), contentPadding = androidx.compose.foundation.layout.PaddingValues(vertical = 8.dp)) {
                    items(rows, key = { it.key }) { row ->
                        when (row) {
                            is Row.Day -> DaySeparator(row.label)
                            is Row.Sent -> MessageBubble(row.message, row.message.senderType == vm.mySide, vm.staff, vm.urls, actions)
                            is Row.Out -> PendingBubble(row.item, onRetry = { vm.retry(row.item.clientId) }, onDiscard = { vm.discard(row.item.clientId) })
                        }
                    }
                }
            }
            if (conversation?.blocked == true) {
                Text(
                    stringResource(if (vm.staff) R.string.error_blocked_by_customer else R.string.error_blocked_by_you),
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).padding(16.dp).navigationBarsPadding(),
                )
            } else {
                Composer(vm, language)
            }
        }
    }

    selected?.let { message ->
        MessageSheet(
            message = message,
            mine = message.senderType == vm.mySide,
            mySide = vm.mySide,
            onDismiss = { selected = null },
            onReact = { emoji -> vm.react(message, emoji) },
            onReply = { vm.replyTo = message },
            onEdit = { vm.startEdit(message) },
            onDelete = { vm.delete(message) },
        )
    }

    if (renaming) {
        var name by remember { mutableStateOf(conversation?.customerName.orEmpty()) }
        AlertDialog(
            onDismissRequest = { renaming = false },
            title = { Text(stringResource(R.string.rename_customer)) },
            text = {
                Column {
                    Text(stringResource(R.string.rename_customer_explanation), style = MaterialTheme.typography.bodySmall)
                    Spacer(Modifier.size(8.dp))
                    OutlinedTextField(value = name, onValueChange = { name = it }, singleLine = true)
                }
            },
            confirmButton = { TextButton(onClick = { renaming = false; vm.rename(name) }) { Text(stringResource(R.string.save)) } },
            dismissButton = { TextButton(onClick = { renaming = false }) { Text(stringResource(R.string.cancel)) } },
        )
    }
}

@Composable
private fun DaySeparator(label: String) {
    Box(Modifier.fillMaxWidth().padding(vertical = 8.dp), contentAlignment = Alignment.Center) {
        Text(
            label,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.clip(RoundedCornerShape(8.dp)).background(MaterialTheme.colorScheme.surface).padding(horizontal = 10.dp, vertical = 4.dp),
        )
    }
}

@Composable
private fun RequestBanner(onAccept: () -> Unit, onBlock: () -> Unit) {
    Surface(color = MaterialTheme.colorScheme.secondaryContainer) {
        Column(Modifier.fillMaxWidth().padding(12.dp)) {
            Text(stringResource(R.string.request_banner))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 8.dp)) {
                Button(onClick = onAccept) { Text(stringResource(R.string.accept)) }
                OutlinedButton(onClick = onBlock) { Text(stringResource(R.string.block)) }
            }
        }
    }
}

@Composable
private fun Composer(vm: ThreadViewModel, language: String) {
    var attachMenu by remember { mutableStateOf(false) }
    var captureUri by remember { mutableStateOf<Uri?>(null) }
    var stickerSheet by remember { mutableStateOf(false) }
    var locationDialog by remember { mutableStateOf(false) }
    var contactDialog by remember { mutableStateOf(false) }
    val startRecording = rememberStartRecording(vm)

    val pickDocuments = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        uris.forEach(vm::addDocument)
    }

    val pickMedia = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(10)) { uris ->
        uris.forEach(vm::addMedia)
    }
    val noCamera = stringResource(R.string.no_camera)
    val takePhoto = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { saved ->
        if (saved) captureUri?.let(vm::addMedia)
    }
    val takeVideo = rememberLauncherForActivityResult(ActivityResultContracts.CaptureVideo()) { saved ->
        if (saved) captureUri?.let(vm::addMedia)
    }

    Surface(color = MaterialTheme.colorScheme.surface) {
        Column(Modifier.navigationBarsPadding()) {
            vm.replyTo?.let { reply ->
                Banner(
                    title = stringResource(R.string.replying_to),
                    text = messagePreview(reply, language),
                    onClose = { vm.replyTo = null },
                )
            }
            vm.editing?.let {
                Banner(title = stringResource(R.string.editing), text = it.text.orEmpty(), onClose = vm::cancelEdit)
            }
            if (vm.staged.isNotEmpty()) {
                LazyRow(Modifier.padding(8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(vm.staged.toList()) { media ->
                        Box(Modifier.size(80.dp).clip(RoundedCornerShape(10.dp)).background(Petroleo)) {
                            if (media.type == "document") {
                                DocumentChip(media.fileName.orEmpty())
                            } else {
                                AsyncImage(model = media.uri, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(80.dp))
                            }
                            if (media.type == "video") Icon(Icons.Default.PlayArrow, null, tint = Color.White, modifier = Modifier.align(Alignment.Center))
                            Box(
                                Modifier.align(Alignment.TopEnd).padding(4.dp).size(22.dp).clip(CircleShape).background(Color.Black.copy(alpha = 0.6f)).clickable { vm.removeMedia(media) },
                                contentAlignment = Alignment.Center,
                            ) { Icon(Icons.Default.Close, stringResource(R.string.remove), tint = Color.White, modifier = Modifier.size(16.dp)) }
                        }
                    }
                }
                if (vm.staged.size == 1 && vm.staged[0].type != "document") {
                    Row(Modifier.padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = vm.viewOnce, onCheckedChange = { vm.viewOnce = it })
                        Text(stringResource(R.string.view_once_toggle), style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
            if (vm.recording) {
                RecordingBar(vm)
                return@Column
            }
            Row(Modifier.padding(6.dp), verticalAlignment = Alignment.CenterVertically) {
                Box {
                    IconButton(onClick = { attachMenu = true }, enabled = vm.editing == null) {
                        Icon(Icons.Default.AttachFile, stringResource(R.string.attach))
                    }
                    DropdownMenu(expanded = attachMenu, onDismissRequest = { attachMenu = false }) {
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Default.PhotoLibrary, null) },
                            text = { Text(stringResource(R.string.gallery)) },
                            onClick = {
                                attachMenu = false
                                pickMedia.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo))
                            },
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Default.PhotoCamera, null) },
                            text = { Text(stringResource(R.string.take_photo)) },
                            onClick = {
                                attachMenu = false
                                val uri = vm.captureUri(video = false)
                                captureUri = uri
                                runCatching { takePhoto.launch(uri) }.onFailure { vm.error = noCamera }
                            },
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Default.Videocam, null) },
                            text = { Text(stringResource(R.string.record_video)) },
                            onClick = {
                                attachMenu = false
                                val uri = vm.captureUri(video = true)
                                captureUri = uri
                                runCatching { takeVideo.launch(uri) }.onFailure { vm.error = noCamera }
                            },
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Default.Description, null) },
                            text = { Text(stringResource(R.string.document)) },
                            onClick = {
                                attachMenu = false
                                pickDocuments.launch(DOCUMENT_PICKER_TYPES)
                            },
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Default.LocationOn, null) },
                            text = { Text(stringResource(R.string.location)) },
                            onClick = { attachMenu = false; locationDialog = true },
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Default.ContactPage, null) },
                            text = { Text(stringResource(R.string.contact)) },
                            onClick = { attachMenu = false; contactDialog = true },
                        )
                    }
                }
                TextField(
                    value = vm.draft,
                    onValueChange = vm::onDraftChange,
                    placeholder = { Text(stringResource(if (vm.staged.isEmpty()) R.string.write_message else R.string.add_caption)) },
                    maxLines = 6,
                    trailingIcon = if (vm.editing == null && vm.staged.isEmpty()) {
                        { IconButton(onClick = { stickerSheet = true }) { Icon(Icons.Default.EmojiEmotions, stringResource(R.string.stickers)) } }
                    } else {
                        null
                    },
                    shape = RoundedCornerShape(24.dp),
                    colors = TextFieldDefaults.colors(
                        focusedIndicatorColor = Color.Transparent,
                        unfocusedIndicatorColor = Color.Transparent,
                    ),
                    modifier = Modifier.weight(1f),
                )
                Spacer(Modifier.width(6.dp))
                // With nothing written, the button records a voice note, as on the web and WhatsApp.
                val voice = vm.draft.isBlank() && vm.staged.isEmpty() && vm.editing == null
                FilledIconButton(
                    onClick = if (voice) startRecording else vm::send,
                    colors = IconButtonDefaults.filledIconButtonColors(containerColor = Mango, contentColor = Tinta),
                ) {
                    if (voice) {
                        Icon(Icons.Default.Mic, stringResource(R.string.record_voice))
                    } else {
                        Icon(Icons.AutoMirrored.Filled.Send, stringResource(R.string.send))
                    }
                }
            }
        }
    }

    if (stickerSheet) StickerSheet(vm, onDismiss = { stickerSheet = false })
    if (locationDialog) LocationDialog(onSend = vm::sendLocation, onDismiss = { locationDialog = false })
    if (contactDialog) ContactDialog(onSend = vm::sendContact, onDismiss = { contactDialog = false })
}

@Composable
private fun Banner(title: String, text: String, onClose: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant).padding(start = 12.dp, top = 6.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.labelSmall, color = Petroleo, fontWeight = FontWeight.Bold)
            Text(text, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodySmall)
        }
        IconButton(onClick = onClose) { Icon(Icons.Default.Close, stringResource(R.string.cancel)) }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MessageSheet(
    message: Message,
    mine: Boolean,
    mySide: String,
    onDismiss: () -> Unit,
    onReact: (String) -> Unit,
    onReply: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
) {
    val clipboard = LocalClipboard.current
    val scope = rememberCoroutineScope()
    var confirmDelete by remember { mutableStateOf(false) }
    ModalBottomSheet(onDismissRequest = onDismiss) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
            QUICK_REACTIONS.forEach { emoji ->
                val chosen = message.reactions[mySide] == emoji
                Text(
                    emoji,
                    style = MaterialTheme.typography.headlineSmall,
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (chosen) Mango.copy(alpha = 0.4f) else Color.Transparent)
                        .clickable { onReact(emoji); onDismiss() }
                        .padding(8.dp),
                )
            }
        }
        ListItem(headlineContent = { Text(stringResource(R.string.reply)) }, modifier = Modifier.clickable { onReply(); onDismiss() })
        message.text?.takeIf { it.isNotEmpty() }?.let { text ->
            ListItem(
                headlineContent = { Text(stringResource(R.string.copy)) },
                modifier = Modifier.clickable {
                    scope.launch { clipboard.setClipEntry(ClipEntry(ClipData.newPlainText("message", text))) }
                    onDismiss()
                },
            )
        }
        if (mine && !message.text.isNullOrEmpty() && withinWindow(message, EDIT_WINDOW_MS)) {
            ListItem(headlineContent = { Text(stringResource(R.string.edit)) }, modifier = Modifier.clickable { onEdit(); onDismiss() })
        }
        if (mine && withinWindow(message, DELETE_WINDOW_MS)) {
            ListItem(
                headlineContent = { Text(stringResource(R.string.delete_for_everyone), color = MaterialTheme.colorScheme.error) },
                modifier = Modifier.clickable { confirmDelete = true },
            )
        }
        Spacer(Modifier.size(24.dp))
    }
    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            text = { Text(stringResource(R.string.delete_confirm)) },
            confirmButton = { TextButton(onClick = { confirmDelete = false; onDelete(); onDismiss() }) { Text(stringResource(R.string.delete)) } },
            dismissButton = { TextButton(onClick = { confirmDelete = false }) { Text(stringResource(R.string.cancel)) } },
        )
    }
}
