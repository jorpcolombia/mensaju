import Foundation

// A port of packages/shared-types/src/preview.ts: one line standing for a message, as the server stores it
// (always in Spanish) and translated to the phone's language when shown. Keep both in step: the cases of
// packages/shared-types/fixtures/preview.json test every copy.

private struct PreviewTexts {
    var deleted, sticker, location, message, voice, files: String
    /** One and several, by attachment type, in a fixed order. */
    var names: [(type: String, one: String, many: String)]

    var words: [String] { [deleted, message, voice, files, location] + names.flatMap { [$0.one, $0.many] } }
}

private let previewTexts: [String: PreviewTexts] = [
    "es": PreviewTexts(
        deleted: "Mensaje eliminado", sticker: "Sticker", location: "Ubicación", message: "Mensaje", voice: "Mensaje de voz", files: "archivos",
        names: [("image", "Foto", "fotos"), ("video", "Video", "videos"), ("audio", "Audio", "audios"), ("document", "Documento", "documentos")]
    ),
    "en": PreviewTexts(
        deleted: "Message deleted", sticker: "Sticker", location: "Location", message: "Message", voice: "Voice message", files: "files",
        names: [("image", "Photo", "photos"), ("video", "Video", "videos"), ("audio", "Audio", "audio files"), ("document", "Document", "documents")]
    ),
    "pt": PreviewTexts(
        deleted: "Mensagem apagada", sticker: "Figurinha", location: "Localização", message: "Mensagem", voice: "Mensagem de voz", files: "arquivos",
        names: [("image", "Foto", "fotos"), ("video", "Vídeo", "vídeos"), ("audio", "Áudio", "áudios"), ("document", "Documento", "documentos")]
    ),
]

private let previewIcons = ["image": "📷", "video": "🎥", "audio": "🎵", "document": "📄"]

private func texts(_ language: String) -> PreviewTexts { previewTexts[language] ?? previewTexts["es"]! }

/** The first 140 UTF-16 units, as JavaScript's `slice(0, 140)` cuts it. */
private func cut(_ text: String) -> String {
    text.utf16.count <= 140 ? text : String(decoding: Array(text.utf16.prefix(140)), as: UTF16.self)
}

/** The line of a message, in `language`. */
func messagePreview(_ message: Message, language: String) -> String {
    let t = texts(language)
    if message.deletedAt != nil { return "🚫 \(t.deleted)" }
    if let text = message.text, !text.isEmpty { return cut(text) }
    if let sticker = message.sticker {
        if sticker.gif { return sticker.label == "GIF" ? "GIF" : "GIF: \(sticker.label)" }
        return "\(t.sticker): \(sticker.label)"
    }
    if let location = message.location { return "📍 \(location.name ?? t.location)" }
    if let contact = message.contact { return "👤 \(contact.name)" }
    if let poll = message.poll { return "📊 \(cut(poll.question))" }
    let attachments = message.attachments
    guard let first = attachments.first else { return t.message }
    if attachments.contains(where: { $0.type != first.type }) { return "📎 \(attachments.count) \(t.files)" }
    if attachments.count == 1 {
        if first.isVoice { return "🎤 \(t.voice)" }
        if first.type == "document", let name = first.fileName { return "📄 \(name)" }
    }
    guard let names = t.names.first(where: { $0.type == first.type }) else { return t.message }
    return "\(previewIcons[first.type] ?? "📎") \(attachments.count == 1 ? names.one : "\(attachments.count) \(names.many)")"
}

/** A stored preview in another language. What someone wrote stays as it is. */
func translatePreview(_ preview: String, language: String) -> String {
    if language == "es" { return preview }
    let es = texts("es"), target = texts(language)
    if preview == es.message { return target.message }
    if preview.hasPrefix("\(es.sticker): ") { return target.sticker + preview.dropFirst(es.sticker.count) }
    guard let icon = ["🚫", "📎", "🎤", "📷", "🎥", "🎵", "📄", "📍"].first(where: { preview.hasPrefix("\($0) ") }) else { return preview }
    var rest = preview.dropFirst(icon.count + 1)
    var count = ""
    if let space = rest.firstIndex(of: " "), rest[..<space].allSatisfy({ ("0"..."9").contains($0) }), space != rest.startIndex {
        count = "\(rest[..<space]) "
        rest = rest[rest.index(after: space)...]
    }
    guard let at = es.words.firstIndex(of: String(rest)) else { return preview }
    return "\(icon) \(count)\(target.words[at])"
}
