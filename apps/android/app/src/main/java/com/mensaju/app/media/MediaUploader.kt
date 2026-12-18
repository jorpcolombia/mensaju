package com.mensaju.app.media

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns
import androidx.core.content.FileProvider
import androidx.exifinterface.media.ExifInterface
import com.mensaju.app.data.Api
import com.mensaju.app.data.ApiException
import com.mensaju.app.data.Attachment
import com.mensaju.app.data.PresignRequest
import com.mensaju.app.data.presign
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody
import okio.BufferedSink
import okio.source

/** A photo or video ready to go up: where its bytes are and what the API is told about it. */
data class PreparedMedia(
    val uri: Uri,
    val type: String,
    val mimeType: String,
    val sizeBytes: Long,
    val width: Int? = null,
    val height: Int? = null,
    val durationMs: Long? = null,
    val fileName: String? = null,
    val waveform: List<Int>? = null,
)

/**
 * Files to send, as `lib/upload.ts` does in the web: photos are shrunk to 2048 px on their long
 * side and saved again as JPEG, which also drops their location; videos, voice notes and documents go
 * as they are, up to the limits of `packages/shared-types/src/limits.ts` (documents only of the types
 * of `DOCUMENT_TYPES`, see [documentMimeType]). Files go straight to storage with a presigned link.
 */
class MediaUploader(private val context: Context, private val api: Api) {

    fun typeOf(uri: Uri): String? {
        val mime = context.contentResolver.getType(uri) ?: guessMime(uri)
        return when {
            mime == null -> null
            mime.startsWith("image/") -> "image"
            mime.startsWith("video/") -> "video"
            else -> null
        }
    }

    private fun guessMime(uri: Uri): String? = when (uri.lastPathSegment?.substringAfterLast('.', "")?.lowercase()) {
        "jpg", "jpeg" -> "image/jpeg"
        "png" -> "image/png"
        "mp4" -> "video/mp4"
        else -> null
    }

    /**
     * The file behind a `file://` link if it is one the app made in its cache (a resized photo, a voice
     * note, a camera capture), else null: no other plain file is read, sent or deleted.
     */
    private fun ownFile(uri: Uri): File? {
        if (uri.scheme != "file") return null
        val file = File(uri.path ?: return null).canonicalFile
        val cache = context.cacheDir.canonicalFile
        return file.takeIf { f -> OWN_DIRS.any { f.parentFile == File(cache, it) } && f.isFile }
    }

    /** The name the file was chosen with, as the file picker gives it. */
    fun displayName(uri: Uri): String? {
        if (uri.scheme == "file") return ownFile(uri)?.name
        return runCatching {
            context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
                if (cursor.moveToFirst() && !cursor.isNull(0)) cursor.getString(0) else null
            }
        }.getOrNull()
    }

    /** A file in the cache the camera can write to, shared through the FileProvider. */
    fun newCaptureUri(extension: String): Uri {
        val dir = File(context.cacheDir, "captures").apply { mkdirs() }
        val file = File(dir, "${UUID.randomUUID()}.$extension")
        return FileProvider.getUriForFile(context, "${context.packageName}.files", file)
    }

    /**
     * Gets a file ready to go up as `type`: "image" and "video" from the gallery or the camera,
     * "document" from the file picker (with its [fileName]), "audio" for a voice note (with its [voice]).
     */
    suspend fun prepare(uri: Uri, type: String, fileName: String? = null, voice: VoiceInfo? = null): PreparedMedia =
        withContext(Dispatchers.IO) {
            if (uri.scheme != "content" && ownFile(uri) == null) throw ApiException(400, "attachment_type_mismatch")
            when (type) {
                "image" -> preparePhoto(uri)
                "video" -> prepareVideo(uri)
                "audio" -> prepareVoice(uri, voice)
                "document" -> prepareDocument(uri, fileName)
                else -> throw ApiException(400, "attachment_type_mismatch")
            }
        }

    private fun prepareVoice(uri: Uri, voice: VoiceInfo?): PreparedMedia {
        val size = sizeOf(uri)
        if (size > MAX_AUDIO_BYTES) throw ApiException(413, "attachment_too_large")
        return PreparedMedia(uri, "audio", VoiceRecorder.MIME_TYPE, size, durationMs = voice?.durationMs, waveform = voice?.waveform)
    }

    private fun prepareDocument(uri: Uri, fileName: String?): PreparedMedia {
        // The API takes the name's last 255 characters, and its type by the extension, as the web.
        val name = (fileName ?: displayName(uri))?.takeLast(255) ?: throw ApiException(400, "attachment_type_mismatch")
        val mime = documentMimeType(name) ?: throw ApiException(400, "attachment_type_mismatch")
        val size = sizeOf(uri)
        if (size > MAX_DOCUMENT_BYTES) throw ApiException(413, "attachment_too_large")
        return PreparedMedia(uri, "document", mime, size, fileName = name)
    }

    private fun preparePhoto(uri: Uri): PreparedMedia {
        val resolver = context.contentResolver
        val mime = resolver.getType(uri) ?: guessMime(uri) ?: "image/jpeg"
        // GIFs keep their movement; they are sent as they are.
        if (mime == "image/gif") {
            val size = sizeOf(uri)
            if (size > MAX_IMAGE_BYTES) throw ApiException(413, "attachment_too_large")
            return PreparedMedia(uri, "image", mime, size, null, null)
        }

        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        resolver.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, bounds) }
        if (bounds.outWidth <= 0) throw ApiException(400, "attachment_type_mismatch")
        var sample = 1
        while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= MAX_SIDE) sample *= 2
        val decoded = resolver.openInputStream(uri).use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })
        } ?: throw ApiException(400, "attachment_type_mismatch")

        val rotation = runCatching {
            resolver.openInputStream(uri)!!.use { ExifInterface(it).rotationDegrees }
        }.getOrDefault(0)
        val scale = minOf(1f, MAX_SIDE.toFloat() / maxOf(decoded.width, decoded.height))
        val matrix = Matrix().apply {
            postScale(scale, scale)
            postRotate(rotation.toFloat())
        }
        val bitmap = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)

        val dir = File(context.cacheDir, "uploads").apply { mkdirs() }
        val file = File(dir, "${UUID.randomUUID()}.jpg")
        FileOutputStream(file).use { bitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, it) }
        val prepared = PreparedMedia(Uri.fromFile(file), "image", "image/jpeg", file.length(), bitmap.width, bitmap.height)
        if (bitmap !== decoded) decoded.recycle()
        bitmap.recycle()
        return prepared
    }

    private fun prepareVideo(uri: Uri): PreparedMedia {
        val mime = context.contentResolver.getType(uri) ?: "video/mp4"
        val size = sizeOf(uri)
        if (size > MAX_VIDEO_BYTES) throw ApiException(413, "attachment_too_large")
        val retriever = MediaMetadataRetriever()
        return try {
            retriever.setDataSource(context, uri)
            val rotation = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
            val w = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull()
            val h = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull()
            val turned = rotation == 90 || rotation == 270
            PreparedMedia(
                uri = uri,
                type = "video",
                mimeType = mime,
                sizeBytes = size,
                width = if (turned) h else w,
                height = if (turned) w else h,
                durationMs = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull(),
            )
        } catch (e: Exception) {
            PreparedMedia(uri, "video", mime, size)
        } finally {
            retriever.release()
        }
    }

    private fun sizeOf(uri: Uri): Long {
        if (uri.scheme == "file") return ownFile(uri)?.length() ?: throw ApiException(400, "attachment_type_mismatch")
        context.contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst() && !cursor.isNull(0)) return cursor.getLong(0)
        }
        return context.contentResolver.openAssetFileDescriptor(uri, "r")?.use { it.length } ?: -1
    }

    /** Asks the API where to put it, puts it there, and gives the attachment to send. */
    suspend fun upload(media: PreparedMedia, conversationId: String, onProgress: (Float) -> Unit): Attachment {
        val presign = api.presign(PresignRequest(media.mimeType, media.sizeBytes, media.type, conversationId, media.fileName))
        val body = ProgressBody(context, media.uri, media.mimeType.toMediaType(), media.sizeBytes, onProgress)
        api.upload(presign.uploadUrl, body)
        // Only the copies the app made for sending; never a file of the person's.
        ownFile(media.uri)?.delete()
        return Attachment(
            type = media.type,
            s3Key = presign.s3Key,
            mimeType = media.mimeType,
            sizeBytes = media.sizeBytes,
            durationMs = media.durationMs,
            width = media.width,
            height = media.height,
            fileName = media.fileName,
            waveform = media.waveform,
        )
    }

    private class ProgressBody(
        private val context: Context,
        private val uri: Uri,
        private val type: MediaType,
        private val length: Long,
        private val onProgress: (Float) -> Unit,
    ) : RequestBody() {
        override fun contentType() = type
        override fun contentLength() = length

        override fun writeTo(sink: BufferedSink) {
            // Inside OkHttp's writeTo only an IOException becomes a failed upload (a crash otherwise).
            val input = runCatching { context.contentResolver.openInputStream(uri) }
                .getOrElse { throw IOException("Cannot read $uri", it) } ?: throw IOException("Cannot read $uri")
            input.source().use { source ->
                var sent = 0L
                while (true) {
                    val read = source.read(sink.buffer, CHUNK)
                    if (read == -1L) break
                    sink.flush()
                    sent += read
                    if (length > 0) onProgress(sent.toFloat() / length)
                }
            }
        }
    }

    private companion object {
        const val MAX_SIDE = 2048
        const val JPEG_QUALITY = 85
        const val CHUNK = 64 * 1024L
        /** The folders of `cacheDir` where the app puts files it sends: [preparePhoto], [VoiceRecorder], [newCaptureUri]. */
        val OWN_DIRS = listOf("uploads", "voice", "captures")
        // MAX_ATTACHMENT_BYTES of packages/shared-types/src/limits.ts (androidParity.test.ts checks them).
        const val MAX_IMAGE_BYTES = 15L * 1024 * 1024
        const val MAX_VIDEO_BYTES = 100L * 1024 * 1024
        const val MAX_AUDIO_BYTES = 25L * 1024 * 1024
        const val MAX_DOCUMENT_BYTES = 100L * 1024 * 1024
    }
}
