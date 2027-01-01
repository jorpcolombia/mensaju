import SwiftUI

/** What a message bubble does when touched, decided by the screen. */
struct BubbleActions {
    var onMenu: (Message) -> Void
    var onOpen: (OpenedMedia) -> Void
    var onOpenViewOnce: (Message) -> Void
}

struct MessageBubble: View {
    let message: Message
    let model: ThreadModel
    let playback: AudioPlayback
    let actions: BubbleActions
    @Environment(\.openURL) private var openURL

    private var mine: Bool { message.senderType == model.mySide }
    private var deleted: Bool { message.deletedAt != nil }

    var body: some View {
        VStack(alignment: mine ? .trailing : .leading, spacing: 2) {
            VStack(alignment: isShort ? .trailing : .leading, spacing: 4) {
                if deleted { Text(L("message_deleted")).italic().foregroundStyle(Color.gris) } else { content }
                footer
            }
            .padding(9)
            .background(message.sticker != nil && !deleted ? Color.clear : mine ? Color.burbujaMia : Color.fondo, in: RoundedRectangle(cornerRadius: 14))
            .contentShape(RoundedRectangle(cornerRadius: 14))
            .onLongPressGesture { if !deleted { actions.onMenu(message) } }
            .accessibilityAction(named: L("more")) { if !deleted { actions.onMenu(message) } }
            if !message.reactions.isEmpty, !deleted {
                Text(message.reactions.values.sorted().joined(separator: " ")).font(.footnote)
                    .padding(.horizontal, 7).padding(.vertical, 3)
                    .background(Color.fondo, in: Capsule()).overlay(Capsule().stroke(Color.linea))
            }
        }
        .frame(maxWidth: 300, alignment: mine ? .trailing : .leading)
        .frame(maxWidth: .infinity, alignment: mine ? .trailing : .leading)
        .padding(.horizontal, 10)
        .padding(.vertical, 2)
    }

    private var footer: some View {
        HStack(spacing: 4) {
            if message.editedAt != nil, !deleted { Text(L("edited") + " ·") }
            if message.expiresAt != nil { Image(systemName: "timer") }
            Text(formatTime(message.createdAt))
            if mine, !deleted { Ticks(status: message.status) }
        }
        .font(.caption2)
        .foregroundStyle(Color.gris)
        .frame(maxWidth: .infinity, alignment: .trailing)
        .fixedSize(horizontal: isShort, vertical: false)
    }

    /** A short text's bubble hugs it instead of taking the whole width. */
    private var isShort: Bool {
        deleted || message.attachments.isEmpty && message.replyTo == nil && message.linkPreview == nil && message.poll == nil
            && message.interactive == nil && message.sticker == nil && (message.text ?? "").count < 28
    }

    @ViewBuilder private var content: some View {
        if message.forwarded { note("forwarded") }
        if message.automated { note("automated") }
        if let reply = message.replyTo {
            quote(title: L(reply.senderType == model.mySide ? "you" : "them"), text: translatePreview(reply.preview, language: appLanguage))
        }
        if let once = message.viewOnce { viewOnce(once) }
        ForEach(message.attachments, id: \.s3Key) { AttachmentView(attachment: $0, model: model, playback: playback, actions: actions) }
        if let sticker = message.sticker, let url = AppModel.shared.api.absolute(sticker.url) {
            // A GIF keeps its own shape, as wide as a photo; a sticker is a fixed square.
            let ratio = sticker.gif ? min(2.5, max(0.5, (sticker.width ?? 1) / max(1, sticker.height ?? 1))) : 1
            let width: CGFloat = sticker.gif ? 220 : 140
            AnimatedImage(url: url).frame(width: width, height: width / ratio).clipShape(RoundedRectangle(cornerRadius: 12))
                .accessibilityElement().accessibilityLabel("\(L("sticker")): \(sticker.label)")
        }
        if let place = message.location { location(place) }
        if let contact = message.contact { self.contact(contact) }
        if let poll = message.poll { self.poll(poll) }
        if let text = message.text, !text.isEmpty { Text(linked(text)) }
        if let link = message.linkPreview, let url = URL(string: link.url) {
            Button { openURL(url) } label: {
                VStack(alignment: .leading, spacing: 2) {
                    if let site = link.siteName { Text(site).font(.caption2).foregroundStyle(Color.gris) }
                    if let title = link.title { Text(title).font(.subheadline.weight(.semibold)).lineLimit(2) }
                    if let description = link.description { Text(description).font(.caption).lineLimit(3) }
                }
                .multilineTextAlignment(.leading).inset()
            }
            .buttonStyle(.plain)
        }
        // Only the customer answers; the team sees what it offered.
        ForEach(message.interactive?.options ?? []) { option in
            Button { model.answer(message, option.id) } label: {
                VStack {
                    Text(option.title)
                    if let description = option.description { Text(description).font(.caption) }
                }
            }
            .buttonStyle(SecondaryButton())
            .disabled(mine)
        }
    }

    private func note(_ key: String) -> some View { Text(L(key)).font(.caption2).italic().foregroundStyle(Color.gris) }

    private func quote(title: String, text: String) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(title).font(.caption.bold()).foregroundStyle(Color.acento)
            Text(text).font(.caption).lineLimit(2)
        }
        .inset()
    }

    private func viewOnce(_ once: ViewOnce) -> some View {
        let label = L(once.type == "image" ? "view_once_photo" : "view_once_video")
        return Button { actions.onOpenViewOnce(message) } label: {
            Label(once.viewedAt == nil ? label : "\(label) · \(L("opened"))", systemImage: once.viewedAt == nil ? "1.circle" : "eye.slash")
                .fontWeight(.semibold).inset()
        }
        .buttonStyle(.plain)
        .disabled(mine || once.viewedAt != nil)
    }

    private func location(_ place: MessageLocation) -> some View {
        Button {
            var components = URLComponents(string: "https://maps.apple.com/")!
            components.queryItems = [URLQueryItem(name: "ll", value: "\(place.latitude),\(place.longitude)"), URLQueryItem(name: "q", value: place.name ?? L("location"))]
            if let url = components.url { openURL(url) }
        } label: {
            HStack(alignment: .top) {
                Image(systemName: "mappin.circle.fill").font(.title2).foregroundStyle(Color.acento)
                VStack(alignment: .leading) {
                    Text(place.name ?? L("location")).fontWeight(.semibold)
                    if let address = place.address { Text(address).font(.caption) }
                }
            }
            .inset()
        }
        .buttonStyle(.plain)
    }

    private func contact(_ contact: MessageContact) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Label(contact.name, systemImage: "person.crop.circle").fontWeight(.semibold)
            ForEach(contact.phones, id: \.self) { phone in
                Button(phone) { if let url = URL(string: "tel:" + phone.filter { $0.isNumber || $0 == "+" }) { openURL(url) } }.foregroundStyle(Color.acento)
            }
            ForEach(contact.emails, id: \.self) { Text($0).font(.caption) }
        }
        .inset()
    }

    private func poll(_ poll: MessagePoll) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(poll.question).fontWeight(.semibold)
            ForEach(poll.options) { option in
                let chosen = (poll.votes[model.mySide] ?? []).contains(option.id)
                let count = poll.votes.values.filter { $0.contains(option.id) }.count
                Button { model.vote(message, option.id) } label: {
                    HStack {
                        Image(systemName: chosen ? "checkmark.circle.fill" : "circle").foregroundStyle(Color.acento)
                        Text(option.text).multilineTextAlignment(.leading)
                        Spacer()
                        if count > 0 { Text("\(count)").bold() }
                    }
                    .padding(8)
                    .overlay(RoundedRectangle(cornerRadius: 8).stroke(chosen ? Color.acento : Color.linea))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(chosen ? .isSelected : [])
            }
        }
    }

    /** The text with its web addresses and phones as links. */
    private func linked(_ text: String) -> AttributedString {
        var result = AttributedString(text)
        let types: NSTextCheckingResult.CheckingType = [.link, .phoneNumber]
        guard let detector = try? NSDataDetector(types: types.rawValue) else { return result }
        for match in detector.matches(in: text, range: NSRange(text.startIndex..., in: text)) {
            guard let url = match.url ?? match.phoneNumber.flatMap({ URL(string: "tel:" + $0.filter { $0.isNumber || $0 == "+" }) }),
                  let range = Range(match.range, in: text),
                  let start = AttributedString.Index(range.lowerBound, within: result),
                  let end = AttributedString.Index(range.upperBound, within: result) else { continue }
            result[start..<end].link = url
            result[start..<end].underlineStyle = .single
        }
        return result
    }
}

extension View {
    fileprivate func inset() -> some View {
        padding(8).frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.tinta.opacity(0.07), in: RoundedRectangle(cornerRadius: 9)).contentShape(Rectangle())
    }
}

private struct AttachmentView: View {
    let attachment: Attachment
    let model: ThreadModel
    let playback: AudioPlayback
    let actions: BubbleActions
    @Environment(\.openURL) private var openURL

    var body: some View {
        let url = model.url(attachment)
        Group {
            switch attachment.type {
            case "image": photo(url)
            case "video": video(url)
            case "audio": audio(url)
            default:
                Button { if let url { openURL(url) } } label: {
                    file(icon: "doc.fill", title: attachment.fileName ?? L("document"), detail: Int64(attachment.sizeBytes).formatted(.byteCount(style: .file)))
                }
                .buttonStyle(.plain).disabled(url == nil)
            }
        }
        .task(id: url) { if url == nil { model.resolve(attachment) } }
    }

    private func ratio(_ fallback: Double) -> Double {
        guard let width = attachment.width, let height = attachment.height, width > 0, height > 0 else { return fallback }
        return min(2, max(0.6, width / height))
    }

    private func photo(_ url: URL?) -> some View {
        Button { if let url { actions.onOpen(OpenedMedia(type: "image", url: url)) } } label: {
            Color.tinta.opacity(0.08).aspectRatio(ratio(1), contentMode: .fit)
                .overlay {
                    if let url {
                        AsyncImage(url: url) { phase in
                            if let image = phase.image { image.resizable().scaledToFill() } else if phase.error != nil {
                                // Its link may have expired: a new one, once.
                                Image(systemName: "photo").foregroundStyle(Color.gris).onAppear { model.resolve(attachment) }
                            } else { ProgressView() }
                        }
                    }
                }
                .clipShape(RoundedRectangle(cornerRadius: 10))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(L("photo"))
    }

    private func video(_ url: URL?) -> some View {
        Button { if let url { actions.onOpen(OpenedMedia(type: "video", url: url)) } } label: {
            Color.petroleo.aspectRatio(ratio(1.6), contentMode: .fit)
                .overlay { if let url { Thumbnail(url: url, video: true) } }
                .overlay { Image(systemName: "play.fill").font(.title).foregroundStyle(.white).frame(width: 56, height: 56).background(.black.opacity(0.4), in: Circle()) }
                .overlay(alignment: .bottomLeading) {
                    if let duration = attachment.durationMs { Text(formatDuration(duration)).font(.caption).foregroundStyle(.white).shadow(radius: 2).padding(8) }
                }
                .clipShape(RoundedRectangle(cornerRadius: 10))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(L("play"))
    }

    private func audio(_ url: URL?) -> some View {
        let playing = playback.playing == attachment.s3Key
        let unplayable = playback.unplayable.contains(attachment.s3Key)
        return Button {
            guard let url else { return }
            if unplayable { openURL(url) } else { playback.toggle(attachment.s3Key, url: url) }
        } label: {
            HStack(spacing: 10) {
                Image(systemName: unplayable ? "arrow.up.forward.circle.fill" : playing ? "stop.circle.fill" : "play.circle.fill").font(.largeTitle).foregroundStyle(Color.acento)
                VStack(alignment: .leading, spacing: 4) {
                    if let waveform = attachment.waveform, attachment.isVoice {
                        Waveform(levels: waveform.map { $0 / 100 }, progress: playing ? playback.progress : 0).frame(height: 26)
                    } else {
                        Text(attachment.fileName ?? L("audio")).lineLimit(1)
                        if playing { ProgressView(value: playback.progress) }
                    }
                    Text(unplayable ? L("voice_open") : attachment.durationMs.map(formatDuration) ?? "").font(.caption).foregroundStyle(Color.gris)
                }
            }
            .frame(minWidth: 210)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(url == nil)
        .accessibilityLabel(L(unplayable ? "voice_open" : attachment.isVoice ? "voice_message" : "audio"))
    }

    private func file(icon: String, title: String, detail: String) -> some View {
        HStack(spacing: 10) {
            Image(systemName: icon).font(.title2).foregroundStyle(Color.acento)
            VStack(alignment: .leading) {
                Text(title).fontWeight(.semibold).lineLimit(1)
                Text(detail).font(.caption).foregroundStyle(Color.gris)
            }
        }
        .inset()
    }
}

/** The loudness of a voice note over time (0 to 1), with what was played darker. */
struct Waveform: View {
    let levels: [Double]
    var progress = 0.0

    var body: some View {
        Canvas { context, size in
            let step = size.width / Double(max(1, levels.count))
            for (index, level) in levels.enumerated() {
                let height = max(3, size.height * min(1, level))
                let bar = CGRect(x: Double(index) * step, y: (size.height - height) / 2, width: max(1.5, step * 0.6), height: height)
                let played = Double(index) / Double(max(1, levels.count)) < progress
                context.fill(Path(roundedRect: bar, cornerRadius: 1), with: .color(played ? .acento : .gris.opacity(0.6)))
            }
        }
        .accessibilityHidden(true)
    }
}

/** A message on its way out, with its files' progress, or why it failed and a way to retry. */
struct PendingBubble: View {
    let item: Pending
    let onRetry: () -> Void
    let onDiscard: () -> Void

    var body: some View {
        VStack(alignment: .trailing, spacing: 4) {
            VStack(alignment: .leading, spacing: 6) {
                if !item.media.isEmpty {
                    HStack(spacing: 4) { ForEach(item.media.prefix(4)) { StagedThumbnail(media: $0).frame(width: 64, height: 64) } }
                    if !item.failed { ProgressView(value: min(1, item.progress)).tint(Color.acento) }
                }
                if let text = item.text { Text(text) }
                if item.failed {
                    Label(item.error ?? L("not_sent"), systemImage: "exclamationmark.circle").font(.caption).foregroundStyle(Color.rojo)
                } else {
                    Image(systemName: "clock").font(.caption2).foregroundStyle(Color.gris).accessibilityLabel(L("sending"))
                }
            }
            .padding(9)
            .background(Color.burbujaMia.opacity(0.7), in: RoundedRectangle(cornerRadius: 14))
            if item.failed {
                HStack(spacing: 20) {
                    Button(L("retry"), action: onRetry)
                    Button(L("discard"), action: onDiscard)
                }
                .font(.subheadline)
            }
        }
        .frame(maxWidth: 300, alignment: .trailing)
        .frame(maxWidth: .infinity, alignment: .trailing)
        .padding(.horizontal, 10)
        .padding(.vertical, 2)
    }
}

/** A file chosen to send, small. */
struct StagedThumbnail: View {
    let media: StagedMedia

    var body: some View {
        Group {
            if media.type == "image" || media.type == "video" {
                Thumbnail(url: media.file, video: media.type == "video")
                    .overlay { if media.type == "video" { Image(systemName: "play.fill").foregroundStyle(.white) } }
            } else {
                VStack(spacing: 4) {
                    Image(systemName: media.type == "audio" ? "mic.fill" : "doc.fill").font(.title3)
                    if let name = media.fileName { Text(name).font(.system(size: 9)).lineLimit(2).multilineTextAlignment(.center) }
                }
                .padding(4).frame(maxWidth: .infinity, maxHeight: .infinity).foregroundStyle(.white).background(Color.petroleo)
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: 10))
    }
}
