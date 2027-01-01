import SwiftUI

private let quickReactions = ["👍", "❤️", "😂", "😮", "😢", "🙏"]

/** One row of the thread. */
private enum ThreadRow: Identifiable {
    case day(Date)
    case message(Message)
    case pending(Pending)

    var id: String {
        switch self {
        case let .day(date): "day-\(date.timeIntervalSince1970)"
        case let .message(message): message.id
        case let .pending(item): item.clientId
        }
    }
}

struct ThreadView: View {
    @State private var model: ThreadModel
    @State private var playback = AudioPlayback()
    @Environment(\.scenePhase) private var phase
    @State private var selected: Message?
    @State private var opened: OpenedMedia?
    @State private var renaming = false
    @State private var name = ""

    init(conversationId: String, own: Bool) { _model = State(initialValue: ThreadModel(conversationId: conversationId, own: own)) }

    var body: some View {
        VStack(spacing: 0) {
            if !model.staff, let conversation = model.conversation, conversation.requestPending, !conversation.blocked { request }
            if let error = model.error {
                Button { model.error = nil } label: {
                    HStack {
                        Text(error).multilineTextAlignment(.leading)
                        Spacer()
                        Image(systemName: "xmark").accessibilityLabel(L("close"))
                    }
                    .font(.subheadline).padding(12).foregroundStyle(.white).background(Color(red: 0.68, green: 0.14, blue: 0.1))
                }
                .buttonStyle(.plain)
            }
            messages
            if model.conversation?.blocked == true {
                Text(L(model.staff ? "error_blocked_by_customer" : "error_blocked_by_you")).multilineTextAlignment(.center)
                    .padding(16).frame(maxWidth: .infinity).background(Color.fondo)
            } else {
                Composer(model: model)
            }
        }
        .background(Color.niebla.ignoresSafeArea())
        .toolbar {
            ToolbarItem(placement: .principal) { title }
            ToolbarItem(placement: .topBarTrailing) { menu }
        }
        .brandBar()
        .onAppear {
            model.start()
            model.setVisible(phase == .active)
        }
        .onDisappear {
            playback.stop()
            model.stop()
        }
        .onChange(of: phase) { _, phase in model.setVisible(phase == .active) }
        .onChange(of: model.recording) { if model.recording { playback.stop() } }
        .sheet(item: $selected) { MessageSheet(message: $0, model: model) }
        .fullScreenCover(item: $opened) { MediaViewer(media: $0) }
        .alert(L("rename_customer"), isPresented: $renaming) {
            TextField(L("customer_name_optional"), text: $name)
            Button(L("save")) { model.rename(name) }
            Button(L("cancel"), role: .cancel) {}
        } message: { Text(L("rename_customer_explanation")) }
    }

    /** Newest first: the list is drawn upside down, so it starts at the end and older pages don't move it. */
    private var rows: [ThreadRow] {
        var rows: [ThreadRow] = model.pending.reversed().map { .pending($0) }
        var current: Date?
        for message in model.messages.reversed() {
            let day = parseDate(message.createdAt).map { Calendar.current.startOfDay(for: $0) }
            if let current, day != current { rows.append(.day(current)) }
            current = day
            rows.append(.message(message))
        }
        if let current { rows.append(.day(current)) }
        return rows
    }

    private var messages: some View {
        let actions = BubbleActions(
            onMenu: { selected = $0 },
            onOpen: {
                playback.stop()
                opened = $0
            },
            onOpenViewOnce: { message in Task { opened = await model.openViewOnce(message) } }
        )
        return ScrollViewReader { scroll in
            ScrollView {
                LazyVStack(spacing: 2) {
                    ForEach(rows) { row in
                        Group {
                            switch row {
                            case let .day(date): day(date)
                            case let .message(message): MessageBubble(message: message, model: model, playback: playback, actions: actions)
                            case let .pending(item): PendingBubble(item: item, onRetry: { model.retry(item) }, onDiscard: { model.discard(item) })
                            }
                        }
                        .scaleEffect(y: -1)
                    }
                    if model.hasOlder { ProgressView().padding().onAppear { Task { await model.loadOlder() } }.id("older-\(model.messages.count)") }
                }
                .padding(.vertical, 8)
            }
            .scaleEffect(y: -1)
            .scrollIndicators(.hidden)
            .plainEdges()
            .scrollDismissesKeyboard(.immediately)
            .overlay { if model.loading, model.messages.isEmpty { ProgressView() } }
            .onChange(of: model.pending.count) { old, new in
                if new > old, let last = model.pending.last { withAnimation { scroll.scrollTo(last.clientId) } }
            }
        }
    }

    private func day(_ date: Date) -> some View {
        Text(formatDay(date)).font(.caption.weight(.medium)).padding(.horizontal, 10).padding(.vertical, 5)
            .background(Color.fondo, in: Capsule()).frame(maxWidth: .infinity).padding(.vertical, 6)
    }

    private var title: some View {
        let title = model.conversation.map { conversationTitle($0, staff: model.staff) } ?? ""
        let status: String? = if let typing = model.peerTyping { L(typing == "audio" ? "recording" : "typing") }
            else if model.peerOnline { L("online") }
            else { model.staff ? model.conversation?.accountName : nil }
        // The bar is the avatar's own colour: a lighter circle keeps it visible.
        return HStack(spacing: 10) {
            Avatar(name: title, url: model.staff ? nil : model.conversation?.accountAvatarUrl, size: 34, background: .petroleoClaro)
            VStack(alignment: .leading, spacing: 0) {
                Text(title).font(.headline)
                if let status { Text(status).font(.caption) }
            }
            .lineLimit(1)
        }
        .foregroundStyle(.white)
        .frame(maxWidth: 250)
        .accessibilityElement(children: .combine)
    }

    private var menu: some View {
        Menu {
            let muted = model.conversation?.muted == true
            Button(L(muted ? "unmute" : "mute"), systemImage: muted ? "speaker.wave.2" : "speaker.slash") { model.toggleMute() }
            if model.staff {
                Button(L("rename_customer"), systemImage: "pencil") {
                    name = model.conversation?.customerName ?? ""
                    renaming = true
                }
            } else {
                let blocked = model.conversation?.blocked == true
                Button(L(blocked ? "unblock" : "block"), systemImage: "hand.raised", role: blocked ? nil : .destructive) { model.toggleBlock() }
            }
        } label: { Image(systemName: "ellipsis.circle") }
            .accessibilityLabel(L("more"))
    }

    private var request: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L("request_banner")).font(.subheadline)
            HStack {
                Button(L("accept")) { model.accept() }.buttonStyle(PrimaryButton())
                Button(L("block")) { model.toggleBlock() }.buttonStyle(SecondaryButton())
            }
        }
        .padding(14).background(Color.fondo)
    }
}

extension View {
    /** iOS 26 blurs a list under the bars; on one drawn upside down, the blur covers all of it. */
    @ViewBuilder fileprivate func plainEdges() -> some View {
        if #available(iOS 26, *) { scrollEdgeEffectHidden(true, for: .all) } else { self }
    }
}

/** What can be done with a message: react, reply, copy, edit, delete. */
private struct MessageSheet: View {
    let message: Message
    let model: ThreadModel
    @Environment(\.dismiss) private var dismiss
    @State private var confirmDelete = false

    var body: some View {
        let mine = message.senderType == model.mySide
        let text = message.text ?? ""
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                ForEach(quickReactions, id: \.self) { emoji in
                    let chosen = message.reactions[model.mySide] == emoji
                    Button(emoji) { done { model.react(message, emoji) } }
                        .font(.title).padding(6).background(chosen ? Color.mango.opacity(0.4) : .clear, in: Circle())
                        .frame(maxWidth: .infinity)
                        .accessibilityAddTraits(chosen ? .isSelected : [])
                }
            }
            .padding(.bottom, 8)
            row("reply", "arrowshape.turn.up.left") { model.replyTo = message }
            if !text.isEmpty { row("copy", "doc.on.doc") { UIPasteboard.general.string = text } }
            if mine, !text.isEmpty, withinWindow(message, editWindowMs) { row("edit", "pencil") { model.startEdit(message) } }
            if mine, withinWindow(message, deleteWindowMs) {
                Button { confirmDelete = true } label: { label("delete_for_everyone", "trash") }.foregroundStyle(Color.rojo)
            }
        }
        .padding(20)
        .frame(maxHeight: .infinity, alignment: .top)
        .presentationDetents([.height(320)])
        .presentationDragIndicator(.visible)
        .alert(L("delete_confirm"), isPresented: $confirmDelete) {
            Button(L("delete"), role: .destructive) { done { model.delete(message) } }
            Button(L("cancel"), role: .cancel) {}
        }
    }

    private func done(_ action: () -> Void) {
        action()
        dismiss()
    }

    private func label(_ key: String, _ icon: String) -> some View {
        Label(L(key), systemImage: icon).frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 11).contentShape(Rectangle())
    }

    private func row(_ key: String, _ icon: String, _ action: @escaping () -> Void) -> some View {
        Button { done(action) } label: { label(key, icon) }.buttonStyle(.plain)
    }
}
