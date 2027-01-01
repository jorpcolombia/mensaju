import Foundation
import Observation

/** A photo, video or document chosen to send: a copy of the app's own, in its caches. */
struct StagedMedia: Equatable, Identifiable {
    var id = UUID()
    var file: URL
    var type: String
    var fileName: String?
}

/** What makes a voice note out of an audio file: how long it lasts and its loudness over time (0 to 100). */
struct VoiceInfo: Equatable {
    var durationMs: Int
    var waveform: [Int]
}

/** A message on its way out: shown at once, sent in order, and kept to retry if it fails. */
struct Pending: Equatable, Identifiable {
    var clientId = UUID().uuidString.lowercased()
    var text: String?
    var media: [StagedMedia] = []
    var replyToId: String?
    var viewOnce = false
    /** When the only file is a voice note: its length and waveform. */
    var voice: VoiceInfo?
    var progress = 0.0
    var failed = false
    var error: String?
    /** Files already up, so a retry doesn't upload them again. */
    var uploaded: [Attachment] = []

    var id: String { clientId }
}

/** Where a pending message goes: a conversation, and whether with the customer token of a member of a team (`own`). */
struct OutboxKey: Hashable {
    var conversationId: String
    var own = false
}

/**
 * The messages on their way out, for the whole app, as the web's `lib/outbox.ts`: one at a time per
 * conversation in the order they were written, every send with its `clientId` (kept on a retry, so the server
 * never stores it twice). Leaving the conversation doesn't stop them; coming back shows those pending or failed.
 */
@MainActor @Observable
final class Outbox {
    /** Sends one pending message: uploads what isn't up yet (telling it through `update`) and posts it. */
    typealias Sender = @MainActor (OutboxKey, Pending, @escaping @MainActor ((inout Pending) -> Void) -> Void) async throws -> Message

    private var state: [OutboxKey: [Pending]] = [:]
    @ObservationIgnored private var queues: [OutboxKey: [String]] = [:]
    @ObservationIgnored private var workers: [OutboxKey: Task<Void, Never>] = [:]
    @ObservationIgnored private let sender: Sender
    /** The text shown on a failed message. */
    @ObservationIgnored private let describe: (Error) -> String
    /** A message the server took, for the conversation on screen to show it at once. */
    @ObservationIgnored let sent = Signal<(key: OutboxKey, message: Message)>()

    init(sender: @escaping Sender, describe: @escaping (Error) -> String) {
        self.sender = sender
        self.describe = describe
    }

    func pending(_ key: OutboxKey) -> [Pending] { state[key] ?? [] }

    func enqueue(_ key: OutboxKey, _ item: Pending) {
        state[key, default: []].append(item)
        queue(key, item.clientId)
    }

    /** Sends a failed one again, with the same `clientId` and the files it already uploaded. */
    func retry(_ key: OutboxKey, _ clientId: String) {
        guard pending(key).contains(where: { $0.clientId == clientId && $0.failed }) else { return }
        update(key, clientId) {
            $0.failed = false
            $0.error = nil
        }
        queue(key, clientId)
    }

    /** Drops it: discarded by the person, or it already arrived (by realtime, before the answer to the send). */
    func remove(_ key: OutboxKey, _ clientId: String) {
        guard let item = pending(key).first(where: { $0.clientId == clientId }) else { return }
        let rest = pending(key).filter { $0.clientId != clientId }
        state[key] = rest.isEmpty ? nil : rest
        item.media.forEach { OwnFiles.delete($0.file) }
    }

    /** Signing out: what the last person left pending never goes out. */
    func clear() {
        workers.values.forEach { $0.cancel() }
        workers = [:]
        queues = [:]
        state.values.joined().flatMap(\.media).forEach { OwnFiles.delete($0.file) }
        state = [:]
    }

    private func update(_ key: OutboxKey, _ clientId: String, _ change: (inout Pending) -> Void) {
        guard let index = state[key]?.firstIndex(where: { $0.clientId == clientId }) else { return }
        change(&state[key]![index])
    }

    /** One worker per conversation, taking the sends in order. */
    private func queue(_ key: OutboxKey, _ clientId: String) {
        queues[key, default: []].append(clientId)
        guard workers[key] == nil else { return }
        workers[key] = Task { [weak self] in
            while !Task.isCancelled, let self, let next = self.queues[key]?.first {
                self.queues[key]?.removeFirst()
                await self.process(key, next)
            }
            if !Task.isCancelled { self?.workers[key] = nil }
        }
    }

    private func process(_ key: OutboxKey, _ clientId: String) async {
        // Discarded, or already arrived, while it waited.
        guard let item = pending(key).first(where: { $0.clientId == clientId && !$0.failed }) else { return }
        do {
            let message = try await sender(key, item) { [weak self] change in self?.update(key, clientId, change) }
            guard !Task.isCancelled else { return }
            sent.send((key, message))
            remove(key, clientId)
        } catch {
            guard !Task.isCancelled else { return }
            let text = describe(error)
            update(key, clientId) {
                $0.failed = true
                $0.error = text
            }
        }
    }
}
