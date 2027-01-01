import SwiftUI

struct InboxView: View {
    let model: InboxModel
    @Binding var path: [Route]
    private let app = AppModel.shared
    @Environment(\.scenePhase) private var phase
    @State private var wasAway = false
    @State private var confirmingPhone = false

    /** The team writes from its accounts; someone without one writes to an account as themselves. */
    private var writesAsTeam: Bool { model.staff && !model.sendableAccounts.isEmpty }

    var body: some View {
        list
            .safeAreaInset(edge: .top, spacing: 0) {
                VStack(spacing: 0) {
                    UpdateBanner()
                    tabs
                }
                .background(Color.fondo)
            }
            .overlay(alignment: .bottomTrailing) { newButton }
            .navigationTitle(model.staff ? L("tab_chats") : L("app_name"))
            .toolbar {
                if model.staff { ToolbarItem(placement: .principal) { accountMenu } }
                ToolbarItem(placement: .topBarTrailing) {
                    NavigationLink(value: Route.settings) { Image(systemName: "gearshape") }.accessibilityLabel(L("settings"))
                }
            }
            .brandBar()
            .modifier(StaffSearch(model: model))
            // Coming back from a thread or from the background: what changed meanwhile.
            .onAppear {
                if wasAway { model.reload() }
                wasAway = false
            }
            .onDisappear { wasAway = true }
            .onChange(of: phase) { old, new in
                if old == .background { wasAway = true }
                if new == .active, wasAway {
                    wasAway = false
                    model.reload()
                }
            }
            // A token that arrives later (or a phone just confirmed) brings their own conversations.
            .onChange(of: app.ownCustomer.isReady) { model.reload() }
            .sheet(isPresented: $confirmingPhone) { PhoneSheet(confirming: true) { _ in } }
    }

    private var list: some View {
        List {
            if let error = model.error { Text(error).foregroundStyle(Color.rojo).plainRow() }
            ownNotice
            ForEach(model.rows) { row in
                ConversationRow(model: model, row: row) {
                    model.opened(row)
                    path.append(.thread(id: row.conversation.id, own: row.own && model.staff))
                }
                .onAppear { if row.id == model.rows.last?.id { Task { await model.loadMore() } } }
            }
            if model.rows.isEmpty {
                if model.loading {
                    ProgressView().frame(maxWidth: .infinity).padding(32).plainRow()
                } else if model.error == nil {
                    Text(empty).foregroundStyle(Color.gris).padding(.vertical, 24).plainRow()
                }
            }
            // Room for the button over the last row.
            Color.clear.frame(height: 72).plainRow()
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .background(Color.fondo)
        .refreshable { await model.refresh() }
    }

    private var empty: String {
        switch model.tab {
        case .requests: L("no_requests")
        case .archived: L("no_archived")
        case .chats: L(model.staff && (!model.readableAccounts.isEmpty || !model.showOwn) ? "no_conversations_staff" : "no_conversations_customer")
        }
    }

    /** On the team side, why what organizations write to them isn't there, when it isn't. */
    @ViewBuilder private var ownNotice: some View {
        if model.staff, model.tab == .chats, model.query.isEmpty, model.accountId == nil {
            switch app.ownCustomer {
            case let .needsPhone(waiting):
                Button(L(waiting ? "own_needs_phone_waiting" : "own_needs_phone")) { confirmingPhone = true }
                    .foregroundStyle(Color.acento).plainRow()
            case .failed: Text(L("own_failed")).font(.footnote).foregroundStyle(Color.gris).plainRow()
            default: EmptyView()
            }
        }
    }

    private var tabs: some View {
        Picker("", selection: Binding(get: { model.tab }, set: { model.select(tab: $0) })) {
            Text(L("tab_chats")).tag(InboxTab.chats)
            if !model.staff || model.showOwn { Text(L("tab_requests") + count(model.requestCount)).tag(InboxTab.requests) }
            Text(L("tab_archived") + count(model.archivedCount)).tag(InboxTab.archived)
        }
        .pickerStyle(.segmented)
        .labelsHidden()
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
    }

    private func count(_ number: Int) -> String { number > 0 ? " (\(number))" : "" }

    @ViewBuilder private var accountMenu: some View {
        let accounts = model.readableAccounts
        let name = (accounts.first { $0.id == model.accountId } ?? (accounts.count == 1 ? accounts[0] : nil))?.name ?? L("all_accounts")
        if accounts.count > 1 {
            Menu {
                Picker("", selection: Binding(get: { model.accountId }, set: { model.select(account: $0) })) {
                    Text(L("all_accounts")).tag(String?.none)
                    ForEach(accounts) { Text($0.name).tag(String?.some($0.id)) }
                }
            } label: {
                HStack(spacing: 4) {
                    Text(name).font(.headline).lineLimit(1)
                    Image(systemName: "chevron.down").font(.caption.bold())
                }
                .foregroundStyle(.white)
            }
        } else {
            Text(name).font(.headline).lineLimit(1).foregroundStyle(.white)
        }
    }

    @ViewBuilder private var newButton: some View {
        if !model.staff || writesAsTeam || model.showOwn {
            NavigationLink(value: writesAsTeam ? Route.newConversation : Route.directory) {
                Image(systemName: writesAsTeam ? "square.and.pencil" : "plus.bubble")
                    .font(.title2).foregroundStyle(Color.tintaFija)
                    .frame(width: 58, height: 58)
                    .background(Color.mango, in: Circle())
                    .shadow(color: .black.opacity(0.2), radius: 6, y: 3)
            }
            .accessibilityLabel(L("new_conversation"))
            .padding(20)
        }
    }
}

/** Only the team searches its conversations. */
private struct StaffSearch: ViewModifier {
    let model: InboxModel

    func body(content: Content) -> some View {
        if model.staff {
            content.searchable(
                text: Binding(get: { model.query }, set: { model.search($0) }),
                placement: .navigationBarDrawer(displayMode: .automatic),
                prompt: L("search_conversations")
            )
            .autocorrectionDisabled()
        } else {
            content
        }
    }
}

extension View {
    fileprivate func plainRow() -> some View { listRowSeparator(.hidden).listRowBackground(Color.clear) }
}

private struct ConversationRow: View {
    let model: InboxModel
    let row: InboxRow
    let open: () -> Void

    private var conversation: Conversation { row.conversation }
    /** On their own conversations they are the customer, whichever session. */
    private var staff: Bool { !row.own }

    var body: some View {
        let title = conversationTitle(conversation, staff: staff)
        Button(action: open) {
            HStack(spacing: 14) {
                Avatar(name: title, url: staff ? nil : conversation.accountAvatarUrl)
                VStack(alignment: .leading, spacing: 3) {
                    HStack {
                        Text(title).fontWeight(conversation.unread ? .bold : .semibold).lineLimit(1)
                        Spacer()
                        Text(formatListTime(conversation.lastMessageAt)).font(.caption).foregroundStyle(conversation.unread ? Color.verde : Color.gris)
                    }
                    if let note { Text(note).font(.caption2).foregroundStyle(Color.gris).lineLimit(1) }
                    HStack(spacing: 4) {
                        preview
                        Spacer(minLength: 4)
                        if conversation.muted { Image(systemName: "speaker.slash.fill").accessibilityLabel(L("muted")) }
                        if conversation.pinned { Image(systemName: "pin.fill").accessibilityLabel(L("pinned")) }
                        if conversation.unread { badge }
                    }
                    .font(.caption)
                    .foregroundStyle(Color.gris)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .listRowBackground(Color.clear)
        .listRowSeparatorTint(Color.linea)
        .contextMenu { menu }
        .swipeActions(edge: .trailing) {
            Button(L(conversation.archived ? "unarchive" : "archive"), systemImage: "archivebox") { model.toggleArchive(row) }.tint(Color.petroleoClaro)
        }
        if row.own, model.tab == .requests {
            HStack {
                if !conversation.blocked { Button(L("accept")) { model.accept(row) }.buttonStyle(PrimaryButton()) }
                Button(L(conversation.blocked ? "unblock" : "block")) { model.toggleBlock(row) }.buttonStyle(SecondaryButton())
            }
            .plainRow()
        }
    }

    /** Which account it is of, among several; or that it is theirs, among the team's. */
    private var note: String? {
        if staff { return model.accountId == nil && model.readableAccounts.count > 1 ? conversation.accountName : nil }
        return model.staff && !model.readableAccounts.isEmpty ? L("writes_to_you") : nil
    }

    @ViewBuilder private var preview: some View {
        // A search result shows the message that matched, not the last one (whose ticks these are).
        let matched = conversation.matchedText.flatMap { $0.isEmpty ? nil : $0 }
        if let typing = model.typing[row.id] {
            Text(L(typing == "audio" ? "recording" : "typing")).font(.subheadline).foregroundStyle(Color.verde)
        } else {
            if matched == nil, let last = conversation.lastMessage, last.senderType == (staff ? Side.agent : Side.customer) { Ticks(status: last.status) }
            Text(matched ?? translatePreview(conversation.lastMessagePreview ?? "", language: appLanguage)).font(.subheadline).lineLimit(1)
        }
    }

    private var badge: some View {
        Text(conversation.unreadCount > 0 ? "\(min(99, conversation.unreadCount))" : " ")
            .font(.caption2.bold()).foregroundStyle(Color.fondo)
            .padding(.horizontal, 6).frame(minWidth: 22, minHeight: 22)
            .background(Color.verde, in: Capsule())
    }

    @ViewBuilder private var menu: some View {
        Button(L(conversation.pinned ? "unpin" : "pin"), systemImage: conversation.pinned ? "pin.slash" : "pin") { model.togglePin(row) }
        Button(L(conversation.muted ? "unmute" : "mute"), systemImage: conversation.muted ? "speaker.wave.2" : "speaker.slash") { model.toggleMute(row) }
        Button(L(conversation.archived ? "unarchive" : "archive"), systemImage: "archivebox") { model.toggleArchive(row) }
        if !conversation.unread { Button(L("mark_unread"), systemImage: "envelope.badge") { model.markUnread(row) } }
    }
}

/** One tick sent, two delivered, two blue ones read. */
struct Ticks: View {
    let status: String?

    var body: some View {
        HStack(spacing: -5) {
            Image(systemName: "checkmark")
            if status == "delivered" || status == "read" { Image(systemName: "checkmark") }
        }
        .font(.system(size: 10, weight: .bold))
        .foregroundStyle(status == "read" ? Color(red: 0.13, green: 0.6, blue: 0.85) : Color.gris)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(L(status == "read" ? "status_read" : status == "delivered" ? "status_delivered" : "status_sent"))
    }
}
