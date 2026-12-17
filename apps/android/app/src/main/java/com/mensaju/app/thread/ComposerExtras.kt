package com.mensaju.app.thread

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.provider.ContactsContract
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import androidx.core.os.CancellationSignal
import coil3.compose.AsyncImage
import com.mensaju.app.MensajuApp
import com.mensaju.app.R
import com.mensaju.app.data.MessageContact
import com.mensaju.app.data.MessageLocation
import com.mensaju.app.data.Sticker
import com.mensaju.app.ui.theme.Mango
import com.mensaju.app.ui.theme.Petroleo
import com.mensaju.app.ui.theme.Tinta
import java.util.Locale
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine

// What the composer sends besides text, photos and videos: stickers, voice notes, documents (their
// chip in the tray), locations and contacts. Each mirrors its web component.

/** A document waiting in the tray: its icon and name. */
@Composable
fun DocumentChip(name: String) {
    Column(
        Modifier.size(80.dp).background(Petroleo).padding(6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Icon(Icons.Default.Description, null, tint = Color.White)
        Text(name, color = Color.White, style = MaterialTheme.typography.labelSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
}

/** Takes the place of the text box while a voice note records (`VoiceRecorder.tsx`). */
@Composable
fun RecordingBar(vm: ThreadViewModel) {
    Row(Modifier.fillMaxWidth().padding(6.dp), verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = vm::cancelRecording) {
            Icon(Icons.Default.Delete, stringResource(R.string.discard_voice), tint = MaterialTheme.colorScheme.error)
        }
        Box(Modifier.size(10.dp).clip(CircleShape).background(MaterialTheme.colorScheme.error))
        Spacer(Modifier.width(8.dp))
        val seconds = vm.recordingMs / 1000
        Text("%d:%02d".format(seconds / 60, seconds % 60), style = MaterialTheme.typography.bodyLarge)
        Spacer(Modifier.width(10.dp))
        Row(Modifier.weight(1f).height(32.dp), horizontalArrangement = Arrangement.spacedBy(2.dp), verticalAlignment = Alignment.CenterVertically) {
            vm.recordingLevels.forEach { level ->
                Box(Modifier.width(3.dp).height((4 + level * 0.28f).dp).clip(RoundedCornerShape(2.dp)).background(Petroleo))
            }
        }
        FilledIconButton(
            onClick = vm::finishRecording,
            colors = IconButtonDefaults.filledIconButtonColors(containerColor = Mango, contentColor = Tinta),
        ) { Icon(Icons.AutoMirrored.Filled.Send, stringResource(R.string.send_voice)) }
    }
}

private data class StickerSection(val key: String, val name: String, val stickers: List<Sticker>)

/** Stickers of our own, and GIFs and stickers from KLIPY in a tab apart, as KLIPY's terms ask. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StickerSheet(vm: ThreadViewModel, onDismiss: () -> Unit) {
    var tab by rememberSaveable { mutableIntStateOf(0) }
    ModalBottomSheet(onDismissRequest = onDismiss) {
        PrimaryTabRow(selectedTabIndex = tab, modifier = Modifier.padding(bottom = 8.dp)) {
            Tab(selected = tab == 0, onClick = { tab = 0 }, text = { Text(stringResource(R.string.stickers)) })
            Tab(selected = tab == 1, onClick = { tab = 1 }, text = { Text(stringResource(R.string.gifs)) })
        }
        if (tab == 0) StickerPacks(vm, onDismiss) else KlipyPicker(vm, onPicked = onDismiss)
        Spacer(Modifier.height(16.dp))
    }
}

/** The stickers of the account's organization, the person's favorites and those sent last (`StickerPicker.tsx`). */
@Composable
private fun StickerPacks(vm: ThreadViewModel, onDismiss: () -> Unit) {
    val context = LocalContext.current
    val api = (context.applicationContext as MensajuApp).container.api
    LaunchedEffect(Unit) { vm.loadStickers() }
    // Read once, so the row doesn't shuffle under the finger.
    val recent = remember { vm.recentStickers() }
    val recentName = stringResource(R.string.stickers_recent)
    val favoritesName = stringResource(R.string.stickers_favorites)
    val data = vm.stickers
    Column {
        if (data == null) {
            Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                val problem = vm.stickersError
                if (problem == null) {
                    CircularProgressIndicator()
                } else {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(problem, color = MaterialTheme.colorScheme.error)
                        TextButton(onClick = vm::loadStickers) { Text(stringResource(R.string.retry)) }
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            return@Column
        }
        // What was sent in another conversation may not be on offer in this one.
        val usable = (data.packs.flatMap { it.stickers } + data.favorites).associateBy { it.id }
        val sections = buildList {
            add(StickerSection("recent", recentName, recent.mapNotNull { usable[it] }))
            add(StickerSection("favorites", favoritesName, data.favorites))
            data.packs.forEach { add(StickerSection(it.id, it.name, it.stickers)) }
        }.filter { it.stickers.isNotEmpty() }
        if (sections.isEmpty()) {
            Text(stringResource(R.string.stickers_none), Modifier.padding(24.dp))
            return@Column
        }
        // Where each section starts in the grid: its title, then its stickers.
        val starts = sections.runningFold(0) { at, section -> at + 1 + section.stickers.size }
        val grid = rememberLazyGridState()
        val scope = rememberCoroutineScope()
        LazyRow(Modifier.padding(horizontal = 8.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            items(sections.indices.toList()) { i ->
                val section = sections[i]
                Box(
                    Modifier.size(40.dp).clip(RoundedCornerShape(8.dp)).clickable { scope.launch { grid.scrollToItem(starts[i]) } },
                    contentAlignment = Alignment.Center,
                ) {
                    when (section.key) {
                        "recent" -> Icon(Icons.Default.Schedule, section.name)
                        "favorites" -> Icon(Icons.Default.Star, section.name)
                        else -> AsyncImage(model = api.absolute(section.stickers[0].url), contentDescription = section.name, modifier = Modifier.size(32.dp))
                    }
                }
            }
        }
        LazyVerticalGrid(
            columns = GridCells.Adaptive(76.dp),
            state = grid,
            modifier = Modifier.fillMaxWidth().heightIn(max = 420.dp).padding(horizontal = 8.dp),
        ) {
            sections.forEach { section ->
                item(key = "title-${section.key}", span = { GridItemSpan(maxLineSpan) }) {
                    Text(section.name, style = MaterialTheme.typography.titleSmall, modifier = Modifier.padding(vertical = 8.dp))
                }
                items(section.stickers, key = { "${section.key}-${it.id}" }) { sticker ->
                    val label = stringResource(R.string.send_sticker, sticker.label)
                    AsyncImage(
                        model = api.absolute(sticker.url),
                        contentDescription = label,
                        modifier = Modifier.size(76.dp).padding(4.dp).clickable {
                            vm.sendSticker(sticker)
                            onDismiss()
                        },
                    )
                }
            }
        }
    }
}

private fun Context.has(permission: String) = ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED

/** Where the phone is now, from GPS or the network, or null when it can't tell. */
@SuppressLint("MissingPermission")
private suspend fun currentLocation(context: Context): Location? {
    val manager = context.getSystemService(LocationManager::class.java) ?: return null
    val provider = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)
        .firstOrNull { runCatching { manager.isProviderEnabled(it) }.getOrDefault(false) } ?: return null
    val fresh = suspendCancellableCoroutine { continuation ->
        val signal = CancellationSignal()
        continuation.invokeOnCancellation { signal.cancel() }
        LocationManagerCompat.getCurrentLocation(manager, provider, signal, ContextCompat.getMainExecutor(context)) { location ->
            if (continuation.isActive) continuation.resumeWith(Result.success(location))
        }
    }
    return fresh ?: runCatching { manager.getLastKnownLocation(provider) }.getOrNull()
}

private fun Double.rounded(): Double = String.format(Locale.US, "%.6f", this).toDouble()

/** Sends where the person is now, with a name for the place if they want (`LocationDialog.tsx`). */
@Composable
fun LocationDialog(onSend: (MessageLocation) -> Unit, onDismiss: () -> Unit) {
    val context = LocalContext.current
    var place by remember { mutableStateOf<Pair<Double, Double>?>(null) }
    var problem by remember { mutableStateOf<String?>(null) }
    var granted by remember { mutableStateOf(context.has(Manifest.permission.ACCESS_FINE_LOCATION) || context.has(Manifest.permission.ACCESS_COARSE_LOCATION)) }
    var name by remember { mutableStateOf("") }
    var address by remember { mutableStateOf("") }
    val denied = stringResource(R.string.location_denied)
    val unknown = stringResource(R.string.location_unknown)

    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
        granted = result.values.any { it }
        if (!granted) problem = denied
    }
    LaunchedEffect(Unit) {
        if (!granted) ask.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
    }
    LaunchedEffect(granted) {
        if (!granted) return@LaunchedEffect
        val location = runCatching { kotlinx.coroutines.withTimeoutOrNull(15_000) { currentLocation(context) } }.getOrNull()
        if (location == null) problem = unknown else place = location.latitude.rounded() to location.longitude.rounded()
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.send_location)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                val at = place
                when {
                    at != null -> Text(stringResource(R.string.location_current, "${at.first}, ${at.second}"))
                    problem == null -> Text(stringResource(R.string.location_finding), color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                OutlinedTextField(value = name, onValueChange = { name = it.take(120) }, singleLine = true, label = { Text(stringResource(R.string.location_name)) })
                OutlinedTextField(value = address, onValueChange = { address = it.take(300) }, label = { Text(stringResource(R.string.location_address)) })
                problem?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            TextButton(
                enabled = place != null,
                onClick = {
                    val (latitude, longitude) = place ?: return@TextButton
                    onSend(MessageLocation(latitude, longitude, name.trim().ifEmpty { null }, address.trim().ifEmpty { null }))
                    onDismiss()
                },
            ) { Text(stringResource(R.string.send)) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}

private val EMAIL = Regex("^\\S+@\\S+\\.\\S+$")

/**
 * Shares a person's card: a name with a phone and an email (`ContactDialog.tsx`). The phone's contacts
 * fill it in: the system picker lends the one chosen, so the app needs no permission to read them.
 */
@Composable
fun ContactDialog(onSend: (MessageContact) -> Unit, onDismiss: () -> Unit) {
    val context = LocalContext.current
    var name by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val uri = result.data?.data ?: return@rememberLauncherForActivityResult
        runCatching {
            context.contentResolver.query(
                uri,
                arrayOf(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER),
                null, null, null,
            )?.use { cursor ->
                if (cursor.moveToFirst()) {
                    cursor.getString(0)?.let { name = it.take(120) }
                    cursor.getString(1)?.let { phone = it.take(40) }
                }
            }
        }
    }
    val ready = name.isNotBlank() && (phone.trim().length >= 3 || EMAIL.matches(email.trim()))
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.send_contact)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = {
                    runCatching { pick.launch(Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI)) }
                }) { Text(stringResource(R.string.contact_from_phone)) }
                OutlinedTextField(value = name, onValueChange = { name = it.take(120) }, singleLine = true, label = { Text(stringResource(R.string.contact_name)) })
                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it.take(40) },
                    singleLine = true,
                    label = { Text(stringResource(R.string.phone)) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                )
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it.take(320) },
                    singleLine = true,
                    label = { Text(stringResource(R.string.contact_email_optional)) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                )
            }
        },
        confirmButton = {
            TextButton(enabled = ready, onClick = {
                onSend(
                    MessageContact(
                        name = name.trim(),
                        phones = listOfNotNull(phone.trim().ifEmpty { null }),
                        emails = listOfNotNull(email.trim().ifEmpty { null }),
                    ),
                )
                onDismiss()
            }) { Text(stringResource(R.string.send)) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}

/** Asks for the microphone if needed, then starts recording. */
@Composable
fun rememberStartRecording(vm: ThreadViewModel): () -> Unit {
    val context = LocalContext.current
    val denied = stringResource(R.string.microphone_denied)
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok) vm.startRecording() else vm.error = denied
    }
    // Leaving the screen mid-recording throws it away.
    DisposableEffect(Unit) { onDispose { vm.cancelRecording() } }
    return {
        if (context.has(Manifest.permission.RECORD_AUDIO)) vm.startRecording() else ask.launch(Manifest.permission.RECORD_AUDIO)
    }
}
