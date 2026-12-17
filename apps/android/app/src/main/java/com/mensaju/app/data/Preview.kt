package com.mensaju.app.data

// A port of packages/shared-types/src/preview.ts: one line standing for a message, as the server
// stores it (always in Spanish) and translated to the phone's language when shown. Keep both in step.

private class PreviewTexts(
    val deleted: String,
    val sticker: String,
    val location: String,
    val message: String,
    val voice: String,
    val files: String,
    val names: Map<String, Pair<String, String>>,
)

private val TEXTS = mapOf(
    "es" to PreviewTexts(
        "Mensaje eliminado", "Sticker", "Ubicación", "Mensaje", "Mensaje de voz", "archivos",
        mapOf("image" to ("Foto" to "fotos"), "video" to ("Video" to "videos"), "audio" to ("Audio" to "audios"), "document" to ("Documento" to "documentos")),
    ),
    "en" to PreviewTexts(
        "Message deleted", "Sticker", "Location", "Message", "Voice message", "files",
        mapOf("image" to ("Photo" to "photos"), "video" to ("Video" to "videos"), "audio" to ("Audio" to "audio files"), "document" to ("Document" to "documents")),
    ),
    "pt" to PreviewTexts(
        "Mensagem apagada", "Figurinha", "Localização", "Mensagem", "Mensagem de voz", "arquivos",
        mapOf("image" to ("Foto" to "fotos"), "video" to ("Vídeo" to "vídeos"), "audio" to ("Áudio" to "áudios"), "document" to ("Documento" to "documentos")),
    ),
)

private val ICONS = mapOf("image" to "📷", "video" to "🎥", "audio" to "🎵", "document" to "📄")

private fun texts(language: String) = TEXTS[language] ?: TEXTS.getValue("es")

private fun words(language: String): List<String> = texts(language).run {
    listOf(deleted, message, voice, files, location) + names.values.flatMap { listOf(it.first, it.second) }
}

/** The line of a message, in `language`. */
fun messagePreview(message: Message, language: String): String {
    val t = texts(language)
    if (message.deletedAt != null) return "🚫 ${t.deleted}"
    message.text?.takeIf { it.isNotEmpty() }?.let { return it.take(140) }
    message.sticker?.takeIf { it.gif }?.let { return if (it.label == "GIF") "GIF" else "GIF: ${it.label}" }
    message.sticker?.let { return "${t.sticker}: ${it.label}" }
    message.location?.let { return "📍 ${it.name ?: t.location}" }
    message.contact?.let { return "👤 ${it.name}" }
    message.poll?.let { return "📊 ${it.question.take(140)}" }
    val attachments = message.attachments
    val first = attachments.firstOrNull() ?: return t.message
    if (attachments.any { it.type != first.type }) return "📎 ${attachments.size} ${t.files}"
    if (attachments.size == 1) {
        if (!first.waveform.isNullOrEmpty()) return "🎤 ${t.voice}"
        if (first.type == "document" && first.fileName != null) return "📄 ${first.fileName}"
    }
    val (one, many) = t.names[first.type] ?: return t.message
    return "${ICONS[first.type] ?: "📎"} ${if (attachments.size == 1) one else "${attachments.size} $many"}"
}

private val PREVIEW_WORD = Regex("^((?:🚫|📎|🎤|📷|🎥|🎵|📄|📍) (?:\\d+ )?)(.+)$")

/** A stored preview in another language. What someone wrote stays as it is. */
fun translatePreview(preview: String, language: String): String {
    if (language == "es") return preview
    val es = texts("es")
    val target = texts(language)
    if (preview == es.message) return target.message
    val sticker = "${es.sticker}: "
    if (preview.startsWith(sticker)) return "${target.sticker}: ${preview.removePrefix(sticker)}"
    val match = PREVIEW_WORD.find(preview) ?: return preview
    val at = words("es").indexOf(match.groupValues[2])
    return if (at < 0) preview else match.groupValues[1] + words(language)[at]
}
