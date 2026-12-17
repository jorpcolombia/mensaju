package com.mensaju.app.thread

import android.content.Intent
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.net.toUri
import coil3.compose.AsyncImage
import coil3.request.ImageRequest
import coil3.video.videoFrameMillis
import com.mensaju.app.R
import com.mensaju.app.data.Attachment
import com.mensaju.app.data.Message
import com.mensaju.app.data.translatePreview
import com.mensaju.app.inbox.Ticks
import com.mensaju.app.ui.appLanguage
import com.mensaju.app.ui.formatTime
import com.mensaju.app.ui.theme.Mango
import com.mensaju.app.ui.theme.Petroleo
import com.mensaju.app.ui.theme.VerdeSuave

private val BubbleShape = RoundedCornerShape(14.dp)

/** What a message bubble does when touched, decided by the screen. */
class BubbleActions(
    val onLongPress: (Message) -> Unit,
    val onOpenMedia: (type: String, url: String) -> Unit,
    val onOpenViewOnce: (Message) -> Unit,
    val onVote: (Message, String) -> Unit,
    val onAnswer: (Message, String) -> Unit,
    val resolveUrl: (Attachment) -> Unit,
)

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun MessageBubble(
    message: Message,
    mine: Boolean,
    staff: Boolean,
    urls: Map<String, String>,
    actions: BubbleActions,
) {
    val context = LocalContext.current
    // The thread is drawn on surfaceVariant; what the other side wrote stands out on surface.
    val background = if (mine) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface
    Column(
        Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 2.dp),
        horizontalAlignment = if (mine) Alignment.End else Alignment.Start,
    ) {
        Column(
            Modifier
                .widthIn(max = 300.dp)
                .clip(BubbleShape)
                .background(if (message.sticker != null && message.deletedAt == null) Color.Transparent else background)
                .combinedClickable(onClick = {}, onLongClick = { if (message.deletedAt == null) actions.onLongPress(message) })
                .padding(8.dp),
        ) {
            if (message.deletedAt != null) {
                Text(
                    stringResource(R.string.message_deleted),
                    fontStyle = FontStyle.Italic,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            } else {
                if (message.forwarded) Label(stringResource(R.string.forwarded))
                if (message.automated) Label(stringResource(R.string.automated))
                message.replyTo?.let { reply ->
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(Color.Black.copy(alpha = 0.06f))
                            .padding(6.dp),
                    ) {
                        Text(
                            stringResource(if (reply.senderType == (if (staff) "agent" else "customer")) R.string.you else R.string.them),
                            style = MaterialTheme.typography.labelSmall,
                            color = Petroleo,
                            fontWeight = FontWeight.Bold,
                        )
                        Text(translatePreview(reply.preview, appLanguage()), maxLines = 2, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodySmall)
                    }
                    Spacer(Modifier.height(4.dp))
                }
                message.viewOnce?.let { once ->
                    ViewOnceContent(message, once.viewedAt != null, mine, actions)
                }
                if (message.attachments.isNotEmpty()) Attachments(message.attachments, urls, actions)
                message.sticker?.let { sticker ->
                    AsyncImage(
                        model = (context.applicationContext as com.mensaju.app.MensajuApp).container.api.absolute(sticker.url),
                        contentDescription = sticker.label,
                        // A GIF keeps its own shape, as wide as a photo; a sticker is a fixed square.
                        modifier = if (sticker.gif) {
                            val ratio = if (sticker.width != null && sticker.height != null && sticker.height > 0) {
                                sticker.width.toFloat() / sticker.height
                            } else {
                                1f
                            }
                            Modifier.width(220.dp).aspectRatio(ratio.coerceIn(0.5f, 2.5f)).clip(RoundedCornerShape(12.dp))
                        } else {
                            Modifier.size(140.dp)
                        },
                    )
                }
                message.location?.let { place ->
                    Row(
                        Modifier.clickable {
                            val uri = "geo:${place.latitude},${place.longitude}?q=${place.latitude},${place.longitude}(${place.name.orEmpty()})".toUri()
                            runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                        },
                    ) {
                        Text("📍 ", style = MaterialTheme.typography.titleMedium)
                        Column {
                            Text(place.name ?: stringResource(R.string.location), fontWeight = FontWeight.SemiBold)
                            place.address?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                        }
                    }
                }
                message.contact?.let { contact ->
                    Text("👤 ${contact.name}", fontWeight = FontWeight.SemiBold)
                    contact.phones.forEach { phone ->
                        Text(
                            phone,
                            color = Petroleo,
                            modifier = Modifier.clickable { runCatching { context.startActivity(Intent(Intent.ACTION_DIAL, "tel:$phone".toUri())) } },
                        )
                    }
                    contact.emails.forEach { Text(it, style = MaterialTheme.typography.bodySmall) }
                }
                message.poll?.let { poll ->
                    Text("📊 ${poll.question}", fontWeight = FontWeight.SemiBold)
                    val mineVotes = poll.votes[if (staff) "agent" else "customer"].orEmpty()
                    poll.options.forEach { option ->
                        val count = poll.votes.values.count { option.id in it }
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .padding(top = 4.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .border(1.dp, if (option.id in mineVotes) Petroleo else MaterialTheme.colorScheme.outline, RoundedCornerShape(8.dp))
                                .clickable { actions.onVote(message, option.id) }
                                .padding(8.dp),
                        ) {
                            Text((if (option.id in mineVotes) "✓ " else "") + option.text, Modifier.weight(1f))
                            if (count > 0) Text(count.toString(), fontWeight = FontWeight.Bold)
                        }
                    }
                }
                message.text?.takeIf { it.isNotEmpty() }?.let { Text(it, style = MaterialTheme.typography.bodyLarge) }
                message.linkPreview?.let { link ->
                    Column(
                        Modifier
                            .padding(top = 4.dp)
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(Color.Black.copy(alpha = 0.05f))
                            .clickable { runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, link.url.toUri())) } }
                            .padding(8.dp),
                    ) {
                        link.siteName?.let { Text(it, style = MaterialTheme.typography.labelSmall) }
                        link.title?.let { Text(it, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis) }
                        link.description?.let { Text(it, style = MaterialTheme.typography.bodySmall, maxLines = 3, overflow = TextOverflow.Ellipsis) }
                    }
                }
                message.interactive?.let { interactive ->
                    // Only the customer answers; the team sees what it offered.
                    interactive.options.forEach { option ->
                        OutlinedButton(
                            onClick = { actions.onAnswer(message, option.id) },
                            enabled = !mine,
                            modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text(option.title)
                                option.description?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                            }
                        }
                    }
                }
            }
            Row(Modifier.align(Alignment.End), verticalAlignment = Alignment.CenterVertically) {
                if (message.editedAt != null && message.deletedAt == null) {
                    Text(stringResource(R.string.edited) + " · ", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                if (message.expiresAt != null) Icon(Icons.Default.Schedule, null, Modifier.size(12.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(formatTime(context, message.createdAt), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (mine && message.deletedAt == null) {
                    Spacer(Modifier.width(4.dp))
                    Ticks(message.status)
                }
            }
        }
        if (message.reactions.isNotEmpty() && message.deletedAt == null) {
            Text(
                message.reactions.values.joinToString(" "),
                modifier = Modifier
                    .padding(horizontal = 6.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(MaterialTheme.colorScheme.surface)
                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(12.dp))
                    .padding(horizontal = 6.dp, vertical = 2.dp),
            )
        }
    }
}

@Composable
private fun Label(text: String) {
    Text(text, style = MaterialTheme.typography.labelSmall, fontStyle = FontStyle.Italic, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

@Composable
private fun ViewOnceContent(message: Message, viewed: Boolean, mine: Boolean, actions: BubbleActions) {
    val photo = message.viewOnce?.type == "image"
    val label = stringResource(if (photo) R.string.view_once_photo else R.string.view_once_video)
    Row(
        Modifier
            .clip(RoundedCornerShape(8.dp))
            .clickable(enabled = !mine && !viewed) { actions.onOpenViewOnce(message) }
            .padding(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(Icons.Default.Visibility, null, tint = Petroleo)
        Spacer(Modifier.width(8.dp))
        Text(if (viewed) "$label · ${stringResource(R.string.opened)}" else label, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun Attachments(attachments: List<Attachment>, urls: Map<String, String>, actions: BubbleActions) {
    val context = LocalContext.current
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        attachments.forEach { attachment ->
            val url = attachment.url ?: urls[attachment.s3Key]?.takeIf { it.isNotEmpty() }
            LaunchedEffect(attachment.s3Key, url) { if (url == null) actions.resolveUrl(attachment) }
            when (attachment.type) {
                "image" -> {
                    val ratio = if ((attachment.width ?: 0) > 0 && (attachment.height ?: 0) > 0) {
                        (attachment.width!!.toFloat() / attachment.height!!).coerceIn(0.5f, 2f)
                    } else {
                        1f
                    }
                    AsyncImage(
                        model = url,
                        contentDescription = stringResource(R.string.photo),
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .widthIn(max = 280.dp)
                            .fillMaxWidth()
                            .aspectRatio(ratio)
                            .clip(RoundedCornerShape(10.dp))
                            .background(Color.Black.copy(alpha = 0.08f))
                            .clickable(enabled = url != null) { actions.onOpenMedia("image", url!!) },
                    )
                }
                "video" -> {
                    Box(
                        Modifier
                            .widthIn(max = 280.dp)
                            .fillMaxWidth()
                            .heightIn(min = 160.dp)
                            .aspectRatio(
                                ((attachment.width?.toFloat() ?: 16f) / (attachment.height?.toFloat() ?: 10f)).coerceIn(0.6f, 2f),
                            )
                            .clip(RoundedCornerShape(10.dp))
                            .background(Petroleo)
                            .clickable(enabled = url != null) { actions.onOpenMedia("video", url!!) },
                        contentAlignment = Alignment.Center,
                    ) {
                        // A frame of the video itself, as the web shows (Coil's video decoder).
                        if (url != null) {
                            AsyncImage(
                                model = ImageRequest.Builder(LocalContext.current).data(url).videoFrameMillis(1000).build(),
                                contentDescription = null,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.matchParentSize(),
                            )
                        }
                        Box(Modifier.size(56.dp).clip(CircleShape).background(Color.Black.copy(alpha = 0.4f)), contentAlignment = Alignment.Center) {
                            Icon(Icons.Default.PlayArrow, stringResource(R.string.play), tint = Color.White, modifier = Modifier.size(36.dp))
                        }
                        attachment.durationMs?.let {
                            Text(
                                duration(it),
                                color = Color.White,
                                style = MaterialTheme.typography.labelSmall,
                                modifier = Modifier.align(Alignment.BottomStart).padding(8.dp),
                            )
                        }
                    }
                }
                "audio" -> FileRow(
                    icon = { Icon(Icons.Default.MusicNote, null, tint = Petroleo) },
                    title = if (!attachment.waveform.isNullOrEmpty()) stringResource(R.string.voice_message) else stringResource(R.string.audio),
                    subtitle = attachment.durationMs?.let { duration(it) },
                    enabled = url != null,
                    onClick = { actions.onOpenMedia("audio", url!!) },
                )
                else -> FileRow(
                    icon = { Icon(Icons.Default.Description, null, tint = Petroleo) },
                    title = attachment.fileName ?: stringResource(R.string.document),
                    subtitle = size(attachment.sizeBytes),
                    enabled = url != null,
                    onClick = { runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, url!!.toUri())) } },
                )
            }
        }
    }
}

@Composable
private fun FileRow(icon: @Composable () -> Unit, title: String, subtitle: String?, enabled: Boolean, onClick: () -> Unit) {
    Row(
        Modifier
            .widthIn(min = 200.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(Color.Black.copy(alpha = 0.05f))
            .clickable(enabled = enabled, onClick = onClick)
            .padding(10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        icon()
        Spacer(Modifier.width(10.dp))
        Column {
            Text(title, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            subtitle?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
        }
    }
}

/** A message on its way out, with its files' progress, or why it failed and a way to retry. */
@Composable
fun PendingBubble(item: Pending, onRetry: () -> Unit, onDiscard: () -> Unit) {
    Column(
        Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 2.dp),
        horizontalAlignment = Alignment.End,
    ) {
        Column(
            Modifier.widthIn(max = 300.dp).clip(BubbleShape).background(VerdeSuave.copy(alpha = 0.7f)).padding(8.dp),
        ) {
            if (item.media.isNotEmpty()) {
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    item.media.take(4).forEach { media ->
                        Box(Modifier.size(64.dp).clip(RoundedCornerShape(8.dp)).background(Petroleo), contentAlignment = Alignment.Center) {
                            when (media.type) {
                                "audio" -> Icon(Icons.Default.Mic, stringResource(R.string.voice_message), tint = Color.White)
                                "document" -> Icon(Icons.Default.Description, media.fileName, tint = Color.White)
                                else -> AsyncImage(model = media.uri, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(64.dp))
                            }
                            if (media.type == "video") Icon(Icons.Default.PlayArrow, null, tint = Color.White)
                        }
                    }
                }
                if (!item.failed) {
                    LinearProgressIndicator(progress = { item.progress }, color = Mango, modifier = Modifier.fillMaxWidth().padding(top = 6.dp))
                }
            }
            item.media.singleOrNull()?.takeIf { it.type == "document" }?.fileName?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            item.sticker?.let { sticker ->
                val context = LocalContext.current
                AsyncImage(
                    model = (context.applicationContext as com.mensaju.app.MensajuApp).container.api.absolute(sticker.url),
                    contentDescription = sticker.label,
                    modifier = Modifier.size(120.dp),
                )
            }
            item.location?.let { place ->
                Text("📍 " + (place.name ?: stringResource(R.string.location)), fontWeight = FontWeight.SemiBold)
            }
            item.contact?.let { Text("👤 ${it.name}", fontWeight = FontWeight.SemiBold) }
            item.text?.let { Text(it, style = MaterialTheme.typography.bodyLarge) }
            Row(Modifier.align(Alignment.End), verticalAlignment = Alignment.CenterVertically) {
                if (item.failed) {
                    Icon(Icons.Default.ErrorOutline, null, tint = MaterialTheme.colorScheme.error, modifier = Modifier.size(14.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(item.error ?: stringResource(R.string.not_sent), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.error)
                } else {
                    Icon(Icons.Default.Schedule, stringResource(R.string.sending), Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
        if (item.failed) {
            Row {
                TextButton(onClick = onRetry) { Text(stringResource(R.string.retry)) }
                TextButton(onClick = onDiscard) { Text(stringResource(R.string.discard)) }
            }
        }
    }
}

private fun duration(ms: Long): String {
    val seconds = ms / 1000
    return "%d:%02d".format(seconds / 60, seconds % 60)
}

private fun size(bytes: Long): String = when {
    bytes >= 1024 * 1024 -> "%.1f MB".format(bytes / 1024f / 1024f)
    bytes >= 1024 -> "${bytes / 1024} KB"
    else -> "$bytes B"
}
