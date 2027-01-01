import AblyPubSubDevice
import Foundation

/** One event of a channel: its name and its JSON. */
struct RealtimeEvent {
    var name: String
    var data: Data

    func decode<T: Decodable>(_ type: T.Type) -> T? { try? JSONDecoder().decode(type, from: data) }
}

/** Ably calls back on the main queue (its default `dispatchQueue`), or hands over to it, always in order. */
private func onMain(_ work: @escaping @MainActor () -> Void) {
    if Thread.isMainThread { MainActor.assumeIsolated(work) } else { DispatchQueue.main.async { MainActor.assumeIsolated(work) } }
}

/** A message's data as JSON: Ably gives objects already read. */
private func json(_ data: Any?) -> Data {
    if let text = data as? String { return Data(text.utf8) }
    if let data = data as? Data { return data }
    if let data, JSONSerialization.isValidJSONObject(data), let encoded = try? JSONSerialization.data(withJSONObject: data) { return encoded }
    return Data("{}".utf8)
}

/**
 * Ably, the way the web uses it: the client only listens, publishing goes through the API, and its tokens come
 * from `POST /ably/token`. One connection listens to the notifications channels of whoever is signed in (new
 * messages, ticks, typing) and another to the conversation open on screen, with its presence ("en línea").
 * Without realtime the app still works: lists reload when shown.
 */
@MainActor
final class Realtime {
    private let api: Api
    private var notifications: PubSubClient?
    private var subscribed: Set<String> = []

    /** What happens in any of the conversations of whoever is signed in. */
    let inboxEvents = Signal<RealtimeEvent>()
    /**
     * A notifications channel started listening without continuity (the first time, or after a long
     * disconnection): what happened before is not in `inboxEvents`. One per channel, so several at once.
     */
    let inboxReattached = Signal<Void>()

    init(api: Api) { self.api = api }

    private func client(_ conversationId: String?) -> PubSubClient {
        let options = ClientOptions()
        options.echoMessages = false
        options.authCallback = { [api] _, done in
            Task { @MainActor in
                do {
                    let request = try await api.ablyTokenRequest(conversationId: conversationId)
                    done(try TokenRequest.fromJson(request as NSString), nil)
                } catch {
                    done(nil, error as NSError)
                }
            }
        }
        return PubSubDevice.createClient(options: options)
    }

    func start() {
        guard notifications == nil else { return }
        let ably = client(nil)
        notifications = ably
        _ = ably.connection.on { [weak self, weak ably] change in
            guard change.current == .connected else { return }
            onMain { if let self, let ably, ably === self.notifications { self.subscribeNotifications(ably) } }
        }
    }

    /** The token names the notification channels it allows: the list of channels comes from its capability. */
    private func subscribeNotifications(_ ably: PubSubClient) {
        guard let capability = ably.auth.tokenDetails?.capability,
              let channels = try? JSONSerialization.jsonObject(with: Data(capability.utf8)) as? [String: Any]
        else { return }
        for name in channels.keys where name.hasSuffix(":notifications") && subscribed.insert(name).inserted {
            let channel = ably.channels.get(name)
            // Before subscribing, which attaches the channel.
            _ = channel.on(.attached) { [weak self] change in
                if !change.resumed { onMain { self?.inboxReattached.send(()) } }
            }
            _ = channel.subscribe { [weak self] message in
                let event = RealtimeEvent(name: message.name ?? "", data: json(message.data))
                onMain { self?.inboxEvents.send(event) }
            }
        }
    }

    func stop() {
        notifications?.close()
        notifications = nil
        subscribed = []
    }

    /** Listens to one conversation until `close()`. */
    func conversation(
        _ id: String,
        onEvent: @escaping @MainActor (RealtimeEvent) -> Void,
        onPeerOnline: @escaping @MainActor (Bool) -> Void,
        onReattached: @escaping @MainActor () -> Void
    ) -> ConversationListener {
        ConversationListener(ably: client(id), id: id, onEvent: onEvent, onPeerOnline: onPeerOnline, onReattached: onReattached)
    }
}

@MainActor
final class ConversationListener {
    private let ably: PubSubClient
    private let channel: RealtimeChannel
    private var present = false
    private var closed = false

    fileprivate init(
        ably: PubSubClient,
        id: String,
        onEvent: @escaping @MainActor (RealtimeEvent) -> Void,
        onPeerOnline: @escaping @MainActor (Bool) -> Void,
        onReattached: @escaping @MainActor () -> Void
    ) {
        self.ably = ably
        channel = ably.channels.get("conversation:\(id)")
        _ = channel.on(.attached) { change in
            // Not resumed: something may have been sent while nobody listened.
            if !change.resumed { onMain(onReattached) }
        }
        _ = channel.subscribe { message in
            let event = RealtimeEvent(name: message.name ?? "", data: json(message.data))
            onMain { onEvent(event) }
        }
        _ = channel.presence.subscribe { [weak ably, weak channel] _ in
            channel?.presence.get { members, _ in
                // By connection: the token's clientId is not always known on this side.
                let mine = ably?.connection.id
                let online = (members ?? []).contains { $0.connectionId != mine }
                onMain { onPeerOnline(online) }
            }
        }
    }

    /** "En línea" for the other side while the conversation is on screen. */
    func setPresent(_ visible: Bool) {
        guard visible != present, !closed else { return }
        present = visible
        if visible { channel.presence.enter(nil) } else { channel.presence.leave(nil) }
    }

    func close() {
        guard !closed else { return }
        if present { channel.presence.leave(nil) }
        closed = true
        ably.close()
    }
}
