import AVFoundation
import CoreTransferable
import Foundation
import ImageIO
import UniformTypeIdentifiers

/** The copies the app makes of what it sends, in its caches: the only files it ever deletes. */
enum OwnFiles {
    static let folder = URL.cachesDirectory.appending(path: "outgoing", directoryHint: .isDirectory)

    static func new(_ fileExtension: String) -> URL {
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let name = UUID().uuidString
        return folder.appending(path: fileExtension.isEmpty ? name : "\(name).\(fileExtension)")
    }

    static func copy(_ file: URL) throws -> URL {
        let copy = new(file.pathExtension)
        try FileManager.default.copyItem(at: file, to: copy)
        return copy
    }

    static func delete(_ file: URL) {
        guard file.standardizedFileURL.deletingLastPathComponent().path == folder.standardizedFileURL.path else { return }
        try? FileManager.default.removeItem(at: file)
    }

    /** At start nothing is on its way out, so what a closed app left behind goes. */
    static func clear() { try? FileManager.default.removeItem(at: folder) }

    static func size(_ file: URL) -> Int { (try? file.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0 }
}

/** What the photo picker gives: a file, copied before the system takes it back. */
struct PickedMedia: Transferable {
    var file: URL
    var type: String

    static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(importedContentType: .movie) { PickedMedia(file: try OwnFiles.copy($0.file), type: "video") }
        FileRepresentation(importedContentType: .image) { PickedMedia(file: try OwnFiles.copy($0.file), type: "image") }
    }
}

/** A file ready to go up: where its bytes are and what the API is told about it. */
struct PreparedMedia {
    var file: URL
    var type: String
    var mimeType: String
    var width: Int?
    var height: Int?
    var durationMs: Int?
    var fileName: String?
    var waveform: [Int]?
}

// MAX_ATTACHMENT_BYTES of packages/shared-types/src/limits.ts (androidParity.test.ts checks them).
let maxImageBytes = 15 * 1024 * 1024
let maxVideoBytes = 100 * 1024 * 1024
let maxAudioBytes = 25 * 1024 * 1024
let maxDocumentBytes = 100 * 1024 * 1024

private let wrongType = ApiError(status: 400, code: "attachment_type_mismatch")

/**
 * Files to send, as `lib/upload.ts` does in the web: photos are shrunk to 2048 px on their long side and saved
 * again as JPEG, which also drops their location; videos become MP4 with H.264, which every browser and phone
 * plays (an iPhone records HEVC in a .mov), also without their location; voice notes and documents go as they are.
 */
enum MediaPreparer {
    static func prepare(_ media: StagedMedia, voice: VoiceInfo?) async throws -> PreparedMedia {
        let prepared: PreparedMedia
        let limit: Int
        switch media.type {
        case "image":
            prepared = try await Task.detached { try photo(media.file) }.value
            limit = maxImageBytes
        case "video":
            prepared = try await video(media.file)
            limit = maxVideoBytes
        case "audio":
            prepared = PreparedMedia(file: media.file, type: "audio", mimeType: VoiceRecorder.mimeType, durationMs: voice?.durationMs, waveform: voice?.waveform)
            limit = maxAudioBytes
        default:
            // The API takes the name's last 255 characters, and its type by the extension, as the web.
            guard let name = media.fileName.map({ String($0.suffix(255)) }), let mime = documentMimeType(name) else { throw wrongType }
            prepared = PreparedMedia(file: media.file, type: "document", mimeType: mime, fileName: name)
            limit = maxDocumentBytes
        }
        if OwnFiles.size(prepared.file) > limit {
            if prepared.file != media.file { OwnFiles.delete(prepared.file) }
            throw ApiError(status: 413, code: "attachment_too_large")
        }
        return prepared
    }

    static func photo(_ file: URL) throws -> PreparedMedia {
        guard let source = CGImageSourceCreateWithURL(file as CFURL, nil) else { throw wrongType }
        // GIFs keep their movement; they are sent as they are.
        if let type = CGImageSourceGetType(source), type as String == UTType.gif.identifier {
            return PreparedMedia(file: file, type: "image", mimeType: "image/gif")
        }
        guard let image = thumbnail(source, side: 2048) else { throw wrongType }
        let output = OwnFiles.new("jpg")
        guard let destination = CGImageDestinationCreateWithURL(output as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { throw wrongType }
        CGImageDestinationAddImage(destination, image, [kCGImageDestinationLossyCompressionQuality: 0.85] as CFDictionary)
        guard CGImageDestinationFinalize(destination) else { throw wrongType }
        return PreparedMedia(file: output, type: "image", mimeType: "image/jpeg", width: image.width, height: image.height)
    }

    /** The image turned as it was taken and at most `side` pixels long. */
    static func thumbnail(_ source: CGImageSource, side: Int) -> CGImage? {
        CGImageSourceCreateThumbnailAtIndex(source, 0, [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: side,
        ] as CFDictionary)
    }

    private static func video(_ file: URL) async throws -> PreparedMedia {
        let asset = AVURLAsset(url: file)
        guard let export = AVAssetExportSession(asset: asset, presetName: AVAssetExportPreset1920x1080) else { throw wrongType }
        let output = OwnFiles.new("mp4")
        export.outputURL = output
        export.outputFileType = .mp4
        export.shouldOptimizeForNetworkUse = true
        export.metadataItemFilter = .forSharing()
        await export.export()
        guard export.status == .completed else {
            OwnFiles.delete(output)
            throw wrongType
        }
        var prepared = PreparedMedia(file: output, type: "video", mimeType: "video/mp4")
        let done = AVURLAsset(url: output)
        if let duration = try? await done.load(.duration), duration.isNumeric { prepared.durationMs = Int(duration.seconds * 1000) }
        if let track = try? await done.loadTracks(withMediaType: .video).first,
           let (size, transform) = try? await track.load(.naturalSize, .preferredTransform) {
            let shown = size.applying(transform)
            prepared.width = Int(abs(shown.width))
            prepared.height = Int(abs(shown.height))
        }
        return prepared
    }
}

extension Api {
    /**
     * What `Outbox` sends with: the files go up first (presign + PUT, kept in `uploaded` for a retry), then
     * `POST /messages` with the message's `clientId`.
     */
    func deliver(_ key: OutboxKey, _ item: Pending, update: @escaping @MainActor ((inout Pending) -> Void) -> Void) async throws -> Message {
        var attachments = item.uploaded
        let total = Double(max(item.media.count, 1))
        for media in item.media.dropFirst(attachments.count) {
            let done = Double(attachments.count)
            let prepared = try await MediaPreparer.prepare(media, voice: item.voice)
            // The copy made for sending goes; the one chosen stays until the message is sent, for a retry.
            defer { if prepared.file != media.file { OwnFiles.delete(prepared.file) } }
            let size = OwnFiles.size(prepared.file)
            let place = try await presign(PresignRequest(
                mimeType: prepared.mimeType, sizeBytes: size, type: prepared.type, conversationId: key.conversationId, fileName: prepared.fileName
            ))
            guard let url = URL(string: place.uploadUrl) else { throw ApiError(status: 0, code: "upload_failed") }
            try await upload(prepared.file, to: url, mimeType: prepared.mimeType) { fraction in
                update { $0.progress = max($0.progress, (done + fraction) / total) }
            }
            attachments.append(Attachment(
                type: prepared.type, s3Key: place.s3Key, mimeType: prepared.mimeType, sizeBytes: size,
                durationMs: prepared.durationMs.map(Double.init), width: prepared.width.map(Double.init), height: prepared.height.map(Double.init),
                fileName: prepared.fileName, waveform: prepared.waveform.map { $0.map(Double.init) }
            ))
            let uploaded = attachments
            update {
                $0.uploaded = uploaded
                $0.progress = (done + 1) / total
            }
        }
        return try await send(SendMessageRequest(
            conversationId: key.conversationId,
            text: item.text,
            attachments: attachments.isEmpty ? nil : attachments,
            viewOnce: item.viewOnce ? true : nil,
            replyToId: item.replyToId,
            clientId: item.clientId
        ))
    }
}
