import Foundation
import Observation

/**
 * One conversation: its messages (merged, never replaced: `mergeMessages`), what it has in the app's `Outbox`
 * (which keeps sending after the screen closes), realtime, presence and read receipts.
 */
@MainActor @Observable
final class ThreadModel {
    /** The web lets one message carry up to 10 files. */
    static let maxFiles = 10

    let conversationId: String
    let staff: Bool
    /** Which side this person writes as. */
    let mySide: String
    @ObservationIgnored private let app = AppModel.shared
    /** On the team side, one where they are the customer: read and written with their customer token. */
    @ObservationIgnored private let own: Bool
    @ObservationIgnored private var api: Api { own ? app.ownApi : app.api }
    @ObservationIgnored private let key: OutboxKey

    private(set) var conversation: Conversation?
    private(set) var messages: [Message] = []
    private(set) var hasOlder = false
    private(set) var loading = true
    var error: String?
    private(set) var peerOnline = false
    private(set) var peerTyping: String?

    var draft = ""
    private(set) var staged: [StagedMedia] = []
    /** Photos being copied or brought from iCloud. */
    private(set) var adding = 0
    var viewOnce = false
    var replyTo: Message?
    private(set) var editing: Message?
    /** Download links of files that came without one (by realtime) or whose link expired. */
    private(set) var urls: [String: URL] = [:]

    @ObservationIgnored private var olderCursor: String?
    @ObservationIgnored private var loadingOlder = false
    @ObservationIgnored private var listener: ConversationListener?
    @ObservationIgnored private var listeners: [() -> Void] = []
    @ObservationIgnored private var visible = false
    @ObservationIgnored private var lastTyping = Date.distantPast
    @ObservationIgnored private var typingTask: Task<Void, Never>?
    @ObservationIgnored private var asked: [String: Int] = [:]

    init(conversationId: String, own: Bool) {
        self.conversationId = conversationId
        self.own = own && AppModel.shared.isStaff
        staff = AppModel.shared.isStaff && !own
        mySide = staff ? Side.agent : Side.customer
        key = OutboxKey(conversationId: conversationId, own: self.own)
        conversation = (self.own ? app.ownConversations : app.conversations)[conversationId]
    }

    var pending: [Pending] { app.outbox.pending(key) }

    func start() {
        guard listener == nil else { return }
        let realtime: Realtime = own ? app.ownRealtime : app.realtime
        listener = realtime.conversation(
            conversationId,
            onEvent: { [weak self] in self?.handle($0) },
            onPeerOnline: { [weak self] in self?.peerOnline = $0 },
            onReattached: { [weak self] in Task { await self?.loadLatest() } }
        )
        listeners = [
            realtime.inboxEvents.listen { [weak self] in self?.handleInbox($0) },
            app.outbox.sent.listen { [weak self] sent in
                guard let self, sent.key == self.key else { return }
                self.merge([sent.message])
                if !self.staff, self.conversation?.requestPending == true { Task { await self.refreshConversation() } }
            },
        ]
        Task { await refreshConversation() }
        Task { await loadLatest() }
    }

    func stop() {
        setVisible(false)
        listener?.close()
        listener = nil
        listeners.forEach { $0() }
        listeners = []
        typingTask?.cancel()
        peerTyping = nil
        peerOnline = false
        cancelRecording()
    }

    private func refreshConversation() async {
        guard let fresh = try? await api.conversation(conversationId) else { return }
        keep(fresh)
    }

    private func keep(_ fresh: Conversation) {
        conversation = fresh
        app.remember(fresh, own: own)
    }

    /** The newest page, merged with what is on screen. */
    private func loadLatest() async {
        let initial = messages.isEmpty
        do {
            let page = try await api.messages(conversationId)
            // So long away that the page doesn't reach what was on screen: start from it, or a gap would stay.
            if let oldest = page.messages.map(\.createdAt).min(), let newest = messages.last?.createdAt, newest < oldest, page.nextCursor != nil {
                messages = []
                olderCursor = page.nextCursor
            }
            merge(page.messages)
            if initial { olderCursor = page.nextCursor }
            hasOlder = olderCursor != nil
            error = nil
            await markReadIfVisible()
        } catch { if initial, !isCancellation(error) { self.error = errorText(error) } }
        loading = false
    }

    func loadOlder() async {
        guard let cursor = olderCursor, !loadingOlder else { return }
        loadingOlder = true
        defer { loadingOlder = false }
        guard let page = try? await api.messages(conversationId, before: cursor), cursor == olderCursor else { return }
        merge(page.messages)
        olderCursor = page.nextCursor
        hasOlder = olderCursor != nil
    }

    private func merge(_ incoming: [Message]) {
        if incoming.isEmpty { return }
        // Arrived (realtime can be faster than the send's answer): no longer pending.
        incoming.compactMap(\.clientId).forEach { app.outbox.remove(key, $0) }
        messages = mergeMessages(messages, incoming)
    }

    private func replace(_ id: String, _ change: (inout Message) -> Void) {
        if let index = messages.firstIndex(where: { $0.id == id }) { change(&messages[index]) }
    }

    private func handle(_ event: RealtimeEvent) {
        switch event.name {
        case "message.new", "message.updated", "message.status":
            guard let message = event.decode(Message.self) else { return }
            merge([message])
            if event.name == "message.new" {
                if message.senderType != mySide { peerTyping = nil }
                Task { await markReadIfVisible() }
            }
        case "message.reaction":
            if let reaction = event.decode(ReactionEvent.self) { replace(reaction.messageId) { $0.reactions = reaction.reactions } }
        case "messages.read", "messages.delivered":
            guard let status = event.decode(StatusEvent.self) else { return }
            let next = event.name == "messages.read" ? "read" : "delivered"
            for id in status.messageIds { replace(id) { if $0.status != "read" { $0.status = next } } }
        case "message.expired":
            if let expired = event.decode(ExpiredEvent.self) { messages.removeAll { $0.id == expired.messageId } }
        case "conversation.disappearing": Task { await refreshConversation() }
        default: break
        }
    }

    private func handleInbox(_ event: RealtimeEvent) {
        guard event.name == "typing", let typing = event.decode(ConversationIdEvent.self), typing.conversationId == conversationId else { return }
        peerTyping = typing.kind ?? "text"
        typingTask?.cancel()
        typingTask = Task {
            try? await Task.sleep(for: .seconds(6))
            if !Task.isCancelled { peerTyping = nil }
        }
    }

    // ---- On screen or not ----

    func setVisible(_ value: Bool) {
        guard value != visible else { return }
        visible = value
        listener?.setPresent(value)
        if value {
            app.notifier.onScreen = conversationId
            Task {
                await app.notifier.clear(conversationId)
                await markReadIfVisible()
            }
        } else if app.notifier.onScreen == conversationId {
            app.notifier.onScreen = nil
        }
    }

    private func markReadIfVisible() async {
        // A message request stays unread until the customer accepts it (lib/messageRequests.ts).
        if !visible || (!staff && conversation?.requestPending == true) { return }
        let unread = messages.filter { $0.senderType != mySide && $0.status != "read" }.map(\.id)
        if unread.isEmpty && conversation?.unread != true { return }
        guard (try? await api.markRead(conversationId)) != nil else { return }
        unread.forEach { replace($0) { $0.status = "read" } }
        conversation?.unreadCount = 0
        conversation?.markedUnread = false
    }

    // ---- Writing ----

    func draftChanged() {
        guard !draft.isEmpty, editing == nil, Date.now.timeIntervalSince(lastTyping) > 4 else { return }
        lastTyping = .now
        Task { try? await api.typing(conversationId) }
    }

    /** What the photo picker or the camera gave, once it is a file of the app's (nil: it couldn't be read). */
    func addMedia(_ pick: @escaping () async throws -> PickedMedia?) {
        adding += 1
        Task {
            if let media = try? await pick() { stage(StagedMedia(file: media.file, type: media.type)) } else { error = L("error_read_file") }
            adding -= 1
        }
    }

    /** A file from the system picker, sent as a document if its type is one that can be (`documentMimeType`). */
    func addDocument(_ file: URL) {
        guard documentMimeType(file.lastPathComponent) != nil else {
            error = L("error_file_type")
            return
        }
        let scoped = file.startAccessingSecurityScopedResource()
        defer { if scoped { file.stopAccessingSecurityScopedResource() } }
        guard let copy = try? OwnFiles.copy(file) else {
            error = L("error_read_file")
            return
        }
        stage(StagedMedia(file: copy, type: "document", fileName: file.lastPathComponent))
    }

    private func stage(_ media: StagedMedia) {
        if staged.count < Self.maxFiles { staged.append(media) } else { OwnFiles.delete(media.file) }
        if !canViewOnce { viewOnce = false }
    }

    func unstage(_ media: StagedMedia) {
        staged.removeAll { $0.id == media.id }
        OwnFiles.delete(media.file)
        if !canViewOnce { viewOnce = false }
    }

    /** One photo or video alone; documents can't be seen only once. */
    var canViewOnce: Bool { staged.count == 1 && staged[0].type != "document" }

    private var written: String { draft.trimmingCharacters(in: .whitespacesAndNewlines) }
    var canSend: Bool { adding == 0 && (!written.isEmpty || (editing == nil && !staged.isEmpty)) }

    func send() {
        guard canSend else { return }
        let text = written
        draft = ""
        if let message = editing {
            editing = nil
            return act { [self] in merge([try await api.edit(message.id, text: text)]) }
        }
        enqueue(Pending(text: text.isEmpty ? nil : text, media: staged, viewOnce: viewOnce && canViewOnce))
        staged = []
        viewOnce = false
    }

    private func enqueue(_ item: Pending) {
        var item = item
        item.replyToId = replyTo?.id
        replyTo = nil
        app.outbox.enqueue(key, item)
    }

    func retry(_ item: Pending) { app.outbox.retry(key, item.clientId) }
    func discard(_ item: Pending) { app.outbox.remove(key, item.clientId) }

    // ---- Voice notes ----

    private(set) var recording = false
    private(set) var recordingMs = 0
    /** The loudness of the last moments, 0 to 1, drawn while it records. */
    private(set) var levels: [Double] = []
    @ObservationIgnored private let recorder = VoiceRecorder()
    @ObservationIgnored private var recordingTask: Task<Void, Never>?

    /** Starts a voice note (the microphone permission is already granted). */
    func startRecording() {
        guard !recording else { return }
        do { try recorder.start() } catch {
            self.error = L("error_microphone")
            return
        }
        recording = true
        levels = []
        recordingTask = Task {
            var told = Date.distantPast
            while !Task.isCancelled {
                levels = (levels + [min(1, recorder.sample() * 1.5)]).suffix(40)
                recordingMs = recorder.elapsedMs
                if Date.now.timeIntervalSince(told) > 4 {
                    told = .now
                    Task { try? await api.typing(conversationId, kind: "audio") }
                }
                try? await Task.sleep(for: .milliseconds(VoiceRecorder.sampleMs))
            }
        }
    }

    func cancelRecording() {
        guard recording else { return }
        stopLoop()
        recorder.cancel()
    }

    /** Stops and sends it; one shorter than half a second is dropped, as on the web. */
    func finishRecording() {
        guard recording else { return }
        let done = recorder.finish()
        stopLoop()
        if let done { enqueue(Pending(media: [StagedMedia(file: done.file, type: "audio")], voice: done.voice)) }
    }

    private func stopLoop() {
        recording = false
        recordingTask?.cancel()
        recordingMs = 0
    }

    // ---- What one does with a message ----

    func startEdit(_ message: Message) {
        editing = message
        replyTo = nil
        draft = message.text ?? ""
    }

    func cancelEdit() {
        editing = nil
        draft = ""
    }

    private func act(_ work: @escaping () async throws -> Void) {
        Task {
            do { try await work() } catch { if !isCancellation(error) { self.error = errorText(error) } }
        }
    }

    func react(_ message: Message, _ emoji: String) {
        act { [self] in
            let reactions = try await api.react(message.id, emoji: message.reactions[mySide] == emoji ? nil : emoji)
            replace(message.id) { $0.reactions = reactions }
        }
    }

    func delete(_ message: Message) {
        act { [self] in
            try await api.deleteForEveryone(message.id)
            replace(message.id) {
                $0.deletedAt = Date.now.ISO8601Format()
                $0.text = nil
                $0.attachments = []
            }
        }
    }

    func vote(_ message: Message, _ optionId: String) {
        guard let poll = message.poll else { return }
        let mine = poll.votes[mySide] ?? []
        let next = mine.contains(optionId) ? mine.filter { $0 != optionId } : poll.multiple ? mine + [optionId] : [optionId]
        act { [self] in
            let updated = try await api.vote(message.id, optionIds: next)
            replace(message.id) { $0.poll = updated }
        }
    }

    /** The customer chooses one of the options the account offered. */
    func answer(_ message: Message, _ optionId: String) {
        let request = SendMessageRequest(
            conversationId: conversationId,
            interactiveReply: InteractiveReply(messageId: message.id, optionId: optionId),
            clientId: UUID().uuidString.lowercased()
        )
        act { [self] in merge([try await api.send(request)]) }
    }

    /** The link of a view-once photo or video, which can be opened once. */
    func openViewOnce(_ message: Message) async -> OpenedMedia? {
        do {
            let opened = try await api.openViewOnce(message.id)
            replace(message.id) { $0.viewOnce?.viewedAt = Date.now.ISO8601Format() }
            return URL(string: opened.url).map { OpenedMedia(type: opened.type, url: $0) }
        } catch {
            self.error = errorText(error)
            return nil
        }
    }

    func url(_ attachment: Attachment) -> URL? { urls[attachment.s3Key] ?? attachment.url.flatMap(URL.init) }

    /** A download link for a file that came without one, or whose link no longer works (asked twice at most). */
    func resolve(_ attachment: Attachment) {
        guard asked[attachment.s3Key, default: 0] < 2 else { return }
        asked[attachment.s3Key, default: 0] += 1
        Task {
            if let link = try? await api.attachmentUrl(conversationId: conversationId, s3Key: attachment.s3Key) { urls[attachment.s3Key] = URL(string: link) }
        }
    }

    // ---- The conversation ----

    func toggleMute() {
        guard let muted = conversation?.muted else { return }
        act { [self] in
            try await api.setPreferences(conversationId, Preferences(muted: !muted))
            conversation?.muted = !muted
        }
    }

    func accept() {
        act { [self] in
            keep(try await api.acceptRequest(conversationId))
            await markReadIfVisible()
        }
    }

    func toggleBlock() {
        guard let blocked = conversation?.blocked else { return }
        act { [self] in
            try await api.setBlocked(conversationId, !blocked)
            conversation?.blocked = !blocked
        }
    }

    func rename(_ name: String) {
        act { [self] in
            let name = name.trimmingCharacters(in: .whitespaces)
            try await api.renameCustomer(conversationId, name: name.isEmpty ? nil : name)
            await refreshConversation()
        }
    }
}
