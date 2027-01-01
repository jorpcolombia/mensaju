import Foundation
import Observation

enum InboxTab { case chats, requests, archived }

/**
 * One inbox for everyone, like `/conversations` in the web: a customer's threads (and their message requests), or
 * for someone signed in to Clerk the conversations of the accounts they can read, with an account filter and
 * search, merged with what organizations write to them (`own` rows, read with their customer token:
 * `AppModel.ownApi`). Realtime events update the row they are about; the list is never reloaded per message, only
 * when a channel starts listening and may have missed something.
 */
@MainActor @Observable
final class InboxModel {
    @ObservationIgnored private let app = AppModel.shared
    @ObservationIgnored let staff = AppModel.shared.isStaff

    private(set) var me: MeResponse?
    private(set) var accountId: String?
    private(set) var tab = InboxTab.chats
    private(set) var query = ""
    /** Their side's list: the team's conversations, or a customer's own when that is the session. */
    private(set) var conversations: [Conversation] = []
    /** On the team side, those where they are the customer. */
    private(set) var received: [Conversation] = []
    private(set) var requestCount = 0
    private var mainArchived = 0
    private var receivedArchived = 0
    private(set) var loading = false
    var error: String?
    private var nextCursor: String?
    private var receivedCursor: String?
    /** Conversations where the other side is writing now, with what (text or audio), by `InboxRow.id`. */
    private(set) var typing: [String: String] = [:]

    @ObservationIgnored private var typingTasks: [String: Task<Void, Never>] = [:]
    @ObservationIgnored private var loadTask: Task<Void, Never>?
    @ObservationIgnored private var reattachTask: Task<Void, Never>?
    @ObservationIgnored private var loadingMore = false
    @ObservationIgnored private var listeners: [() -> Void] = []

    /** How long the notifications channels must stop attaching before the list is asked for again. */
    private static let reattachQuiet = Duration.milliseconds(500)

    var readableAccounts: [MyAccount] { (me?.accounts ?? []).filter(\.canRead) }
    var sendableAccounts: [MyAccount] { (me?.accounts ?? []).filter(\.canSend) }
    var archivedCount: Int { mainArchived + (showOwn ? receivedArchived : 0) }

    /** What organizations write to the person is theirs: it shows with all the accounts or with their personal one. */
    private var personal: Bool {
        accountId == nil || (me?.accounts ?? []).contains { $0.id == accountId && $0.ownerType == "individual" }
    }

    /** Whether the team side shows their own conversations now. */
    var showOwn: Bool { staff && personal && app.ownCustomer.isReady }

    private var search: String { query.trimmingCharacters(in: .whitespaces) }
    private var searching: Bool { staff && search.count >= 2 }

    /** The list on screen, both sides merged like `combineInboxes` in the web. */
    var rows: [InboxRow] {
        func own(_ list: [Conversation]) -> [InboxRow] { list.map { InboxRow(conversation: $0, own: true) } }
        if !staff { return own(conversations) }
        let shown = !showOwn ? [] : searching ? received.filter { ($0.accountName ?? "").localizedCaseInsensitiveContains(search) } : received
        if tab == .requests { return own(shown) }
        if searching { return conversations.map { InboxRow(conversation: $0, own: false) } + own(shown) }
        return combineInboxes(
            team: InboxPart(list: conversations, more: nextCursor != nil),
            own: InboxPart(list: shown, more: showOwn && receivedCursor != nil)
        )
    }

    func start() {
        guard listeners.isEmpty else { return }
        // Listened to before the first load, so a channel that attaches during it is not missed.
        for realtime in [app.realtime!, app.ownRealtime!] {
            listeners.append(realtime.inboxReattached.listen { [weak self] in self?.reattached() })
        }
        listeners.append(app.realtime.inboxEvents.listen { [weak self] in self?.handle($0, own: self?.staff == false) })
        if staff { listeners.append(app.ownRealtime.inboxEvents.listen { [weak self] in self?.handle($0, own: true) }) }
        if staff { Task { me = try? await app.api.me() } }
        reload()
    }

    func stop() {
        listeners.forEach { $0() }
        listeners = []
        loadTask?.cancel()
        reattachTask?.cancel()
    }

    /** Once per burst of channels, after the last one, and letting a load under way show its rows first. */
    private func reattached() {
        reattachTask?.cancel()
        reattachTask = Task {
            try? await Task.sleep(for: Self.reattachQuiet)
            await loadTask?.value
            if !Task.isCancelled { reload() }
        }
    }

    func select(account id: String?) {
        accountId = id
        reload()
    }

    func select(tab next: InboxTab) {
        guard tab != next else { return }
        tab = next
        reload()
    }

    func search(_ text: String) {
        guard text != query else { return }
        query = text
        if search.isEmpty || search.count >= 2 { reload(debounce: true) }
    }

    private func client(own: Bool) -> Api { own && staff ? app.ownApi : app.api }

    private func page(own: Bool, before: String? = nil) async throws -> ConversationsPage {
        if own && staff {
            return try await app.ownApi.conversations(before: before, archived: tab == .archived, requests: tab == .requests)
        }
        return try await app.api.conversations(
            before: before, accountId: accountId, q: searching ? search : nil, archived: tab == .archived, requests: tab == .requests
        )
    }

    func reload(debounce: Bool = false) {
        loadTask?.cancel()
        loadTask = Task { await load(debounce: debounce) }
    }

    /** Pulling the list down: also asks again for their own conversations if that had failed. */
    func refresh() async {
        if staff, app.ownCustomer == .failed { await app.loadOwnCustomer(force: true) }
        reload()
        await loadTask?.value
    }

    private func load(debounce: Bool) async {
        if debounce { try? await Task.sleep(for: .milliseconds(350)) }
        guard !Task.isCancelled else { return }
        loading = true
        error = nil
        // On the team side the requests are only theirs, as a customer.
        let wantsMain = !(staff && tab == .requests)
        let wantsOwn = showOwn
        async let main = firstPage(own: !staff, wanted: wantsMain)
        async let mine = firstPage(own: true, wanted: wantsOwn)
        let (mainPage, ownPage) = await (main, mine)
        // A newer load took over: its answer is the one that counts.
        guard !Task.isCancelled else { return }
        loading = false
        switch mainPage {
        case let .success(page):
            conversations = page.conversations
            nextCursor = page.nextCursor
            if tab == .chats {
                if !staff, let count = page.requestCount { requestCount = count }
                mainArchived = page.archivedCount ?? 0
            }
            delivered(page.conversations, own: !staff)
        case let .failure(failure): error = errorText(failure)
        case nil:
            conversations = []
            nextCursor = nil
        }
        switch ownPage {
        case let .success(page):
            received = page.conversations
            receivedCursor = page.nextCursor
            if tab == .chats {
                if let count = page.requestCount { requestCount = count }
                receivedArchived = page.archivedCount ?? 0
            }
            delivered(page.conversations, own: true)
        case let .failure(failure): error = errorText(failure)
        case nil:
            received = []
            receivedCursor = nil
        }
    }

    private func firstPage(own: Bool, wanted: Bool) async -> Result<ConversationsPage, Error>? {
        guard wanted else { return nil }
        do { return .success(try await page(own: own)) } catch { return .failure(error) }
    }

    /** The phone has them now, read or not: the other side sees two ticks. */
    private func delivered(_ list: [Conversation], own: Bool) {
        list.forEach { remember($0, own: own) }
        let ids = list.filter { $0.unreadCount > 0 }.map(\.id)
        Task { try? await client(own: own).markDelivered(ids) }
    }

    func loadMore() async {
        guard !loading, !loadingMore else { return }
        loadingMore = true
        defer { loadingMore = false }
        let load = loadTask
        if let cursor = nextCursor, let page = try? await page(own: !staff, before: cursor), load == loadTask {
            conversations = append(page, to: conversations, own: !staff)
            nextCursor = page.nextCursor
        }
        if showOwn, !searching, let cursor = receivedCursor, let page = try? await page(own: true, before: cursor), load == loadTask {
            received = append(page, to: received, own: true)
            receivedCursor = page.nextCursor
        }
    }

    private func append(_ page: ConversationsPage, to list: [Conversation], own: Bool) -> [Conversation] {
        let known = Set(list.map(\.id))
        page.conversations.forEach { remember($0, own: own) }
        return list + page.conversations.filter { !known.contains($0.id) }
    }

    private func remember(_ conversation: Conversation, own: Bool) { app.remember(conversation, own: own && staff) }

    // The two lists, by side: `own` is the customer's side, the only one of a customer session.
    private func list(own: Bool) -> [Conversation] { own && staff ? received : conversations }

    private func set(_ list: [Conversation], own: Bool) {
        if own && staff { received = list } else { conversations = list }
    }

    private func change(_ id: String, own: Bool, _ change: (inout Conversation) -> Void) {
        var all = list(own: own)
        guard let index = all.firstIndex(where: { $0.id == id }) else { return }
        change(&all[index])
        remember(all[index], own: own)
        set(all, own: own)
    }

    /** What a row shows when the thread is opened: nothing unread. */
    func opened(_ row: InboxRow) {
        change(row.conversation.id, own: row.own) {
            $0.unreadCount = 0
            $0.markedUnread = false
        }
    }

    private func handle(_ event: RealtimeEvent, own: Bool) {
        switch event.name {
        case "conversation.created", "conversation.updated":
            guard let changed = event.decode(ConversationChangedEvent.self) else { return }
            if !own, let accountId, changed.accountId != accountId { return }
            if own, staff, !showOwn { return }
            let all = list(own: own)
            guard changed.messageId != nil, var row = all.first(where: { $0.id == changed.conversationId }) else {
                // A new conversation, or a change we can't tell from the event: ask for the row.
                Task { await refreshRow(changed.conversationId, own: own) }
                return
            }
            stopTyping(InboxRow.key(row.id, own: own))
            let fromOther = changed.senderType != nil && changed.senderType != (own ? Side.customer : Side.agent)
            row.lastMessageAt = changed.lastMessageAt ?? row.lastMessageAt
            row.lastMessagePreview = changed.lastMessagePreview ?? row.lastMessagePreview
            if let sender = changed.senderType { row.lastMessage = LastMessage(senderType: sender, status: "sent") }
            if fromOther { row.unreadCount += 1 }
            set(sortedInbox([row] + all.filter { $0.id != row.id }), own: own)
            remember(row, own: own)
            if fromOther { Task { try? await client(own: own).markDelivered([row.id]) } }
        case "conversation.read":
            guard let read = event.decode(ConversationIdEvent.self) else { return }
            change(read.conversationId, own: own) {
                $0.unreadCount = 0
                $0.markedUnread = false
            }
        case "conversation.status":
            guard let status = event.decode(ConversationIdEvent.self), let value = status.status else { return }
            change(status.conversationId, own: own) { $0.lastMessage?.status = value }
        case "typing":
            guard let writing = event.decode(ConversationIdEvent.self) else { return }
            let key = InboxRow.key(writing.conversationId, own: own)
            typing[key] = writing.kind ?? "text"
            typingTasks[key]?.cancel()
            typingTasks[key] = Task {
                try? await Task.sleep(for: .seconds(6))
                if !Task.isCancelled { typing[key] = nil }
            }
        default: break
        }
    }

    private func stopTyping(_ key: String) {
        typingTasks[key]?.cancel()
        typing[key] = nil
    }

    private func refreshRow(_ id: String, own: Bool) async {
        guard let fresh = try? await client(own: own).conversation(id) else { return }
        remember(fresh, own: own)
        if !own, let accountId, fresh.accountId != accountId { return }
        let belongs = switch tab {
        case .chats: !fresh.archived && !(fresh.requestPending && own) && !fresh.blocked
        case .archived: fresh.archived
        case .requests: own && (fresh.requestPending || fresh.blocked)
        }
        let others = list(own: own).filter { $0.id != id }
        set(belongs ? sortedInbox([fresh] + others) : others, own: own)
        if !belongs, own, fresh.requestPending { requestCount = max(1, requestCount) }
    }

    // ---- What one person decides about a conversation ----

    private func act(_ work: @escaping () async throws -> Void) {
        Task {
            do { try await work() } catch { if !isCancellation(error) { self.error = errorText(error) } }
        }
    }

    func togglePin(_ row: InboxRow) {
        act { [self] in
            let pinned = !row.conversation.pinned
            try await client(own: row.own).setPreferences(row.conversation.id, Preferences(pinned: pinned))
            change(row.conversation.id, own: row.own) { $0.pinned = pinned }
            set(sortedInbox(list(own: row.own)), own: row.own)
        }
    }

    func toggleMute(_ row: InboxRow) {
        act { [self] in
            let muted = !row.conversation.muted
            try await client(own: row.own).setPreferences(row.conversation.id, Preferences(muted: muted))
            change(row.conversation.id, own: row.own) { $0.muted = muted }
        }
    }

    func toggleArchive(_ row: InboxRow) {
        act { [self] in
            let archived = !row.conversation.archived
            try await client(own: row.own).setPreferences(row.conversation.id, Preferences(archived: archived))
            change(row.conversation.id, own: row.own) { $0.archived = archived }
            set(list(own: row.own).filter { $0.id != row.conversation.id }, own: row.own)
            if row.own, staff { receivedArchived += archived ? 1 : -1 } else { mainArchived += archived ? 1 : -1 }
        }
    }

    func markUnread(_ row: InboxRow) {
        act { [self] in
            try await client(own: row.own).setPreferences(row.conversation.id, Preferences(unread: true))
            change(row.conversation.id, own: row.own) { $0.markedUnread = true }
        }
    }

    /** Requests are only theirs as a customer. */
    func accept(_ row: InboxRow) {
        act { [self] in
            _ = try await client(own: true).acceptRequest(row.conversation.id)
            set(list(own: true).filter { $0.id != row.conversation.id }, own: true)
            requestCount = max(0, requestCount - 1)
        }
    }

    func toggleBlock(_ row: InboxRow) {
        act { [self] in
            let blocked = !row.conversation.blocked
            try await client(own: true).setBlocked(row.conversation.id, blocked)
            change(row.conversation.id, own: true) { $0.blocked = blocked }
        }
    }
}
