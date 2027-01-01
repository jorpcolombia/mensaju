import Foundation
import Observation
import UIKit

/** What the whole app shares, built once (no dependency-injection framework: this is all of it). */
@MainActor @Observable
final class AppModel {
    static let shared = AppModel()

    let sessions = SessionStore()
    @ObservationIgnored let staffAuth = StaffAuth()
    @ObservationIgnored let notifier = Notifier()
    /** Whether this build must or should be updated; `checkVersion` and every `426 app_outdated` set it. */
    private(set) var update = AppUpdate.none
    /** The "new version" banner was closed: not shown again until the app restarts. */
    var updateBannerDismissed = false
    /** A conversation to open, from a tapped notification. */
    var opening: (id: String, own: Bool?)?

    @ObservationIgnored private(set) var api: Api!
    @ObservationIgnored private(set) var realtime: Realtime!
    /**
     * A member of a team as a customer: what organizations write to them, beside their accounts' conversations.
     * `ownApi` calls with that customer token, `ownRealtime` listens to its notifications.
     */
    private(set) var ownCustomer = OwnCustomer.loading
    @ObservationIgnored private(set) var ownApi: Api!
    @ObservationIgnored private(set) var ownRealtime: Realtime!
    /** The messages on their way out, of every conversation: they keep going when its screen closes. */
    @ObservationIgnored private(set) var outbox: Outbox!

    /** Conversations seen lately, to name the ones a notification is about. */
    @ObservationIgnored var conversations: [String: Conversation] = [:]
    /** Those where the person on the team side is the customer, as the customer sees them. */
    @ObservationIgnored var ownConversations: [String: Conversation] = [:]

    @ObservationIgnored private var ownExchange: Task<Void, Never>?
    @ObservationIgnored private var signingOut = false

    var isStaff: Bool { sessions.session == .staff }

    private init() {
        let outdated: (String?) -> Void = { [weak self] url in self?.update = .required(updateURL(url)) }
        api = Api(
            token: { [weak self] in
                guard let self else { return nil }
                if case let .customer(token) = self.sessions.session { return token }
                // Also while signing in: Clerk may already have a session.
                return await self.staffAuth.token()
            },
            onUnauthorized: { [weak self] refused in
                // Only for the token still in use: an answer to an older one changes nothing.
                guard let self, let refused, self.sessions.session == .customer(token: refused) else { return }
                Task { await self.signOut() }
            },
            onOutdated: outdated
        )
        ownApi = Api(
            token: { [weak self] in self?.ownCustomer.token },
            // Expired (30 days) or revoked: a new one from the Clerk session.
            onUnauthorized: { [weak self] refused in
                guard let self, refused != nil, refused == self.ownCustomer.token else { return }
                Task { await self.loadOwnCustomer(force: true) }
            },
            onOutdated: outdated
        )
        realtime = Realtime(api: api)
        ownRealtime = Realtime(api: ownApi)
        outbox = Outbox(
            sender: { [weak self] key, item, update in
                guard let self else { throw CancellationError() }
                // Time to finish if the person leaves the app meanwhile.
                let background = UIApplication.shared.beginBackgroundTask()
                defer { UIApplication.shared.endBackgroundTask(background) }
                return try await (key.own ? self.ownApi : self.api).deliver(key, item, update: update)
            },
            describe: errorText
        )
    }

    func start() {
        OwnFiles.clear()
        notifier.start()
        notifier.onOpen = { [weak self] id, own in self?.opening = (id, own && self?.isStaff == true ? true : nil) }
        _ = realtime.inboxEvents.listen { [weak self] in self?.notify($0, own: false) }
        _ = ownRealtime.inboxEvents.listen { [weak self] in self?.notify($0, own: true) }
        #if DEBUG
            // Signs in without codes, for the tests on the simulator: `-devCustomerToken <token>` (CLAUDE.md).
            if CommandLine.arguments.contains("-devSignedOut") { sessions.clear() }
            if let token = UserDefaults.standard.string(forKey: "devCustomerToken") { sessions.signInCustomer(token) }
        #endif
        if sessions.session != .signedOut { signedIn() }
    }

    private func signedIn() {
        realtime.start()
        registerForPush()
        if isStaff { Task { await loadOwnCustomer() } }
    }

    // ---- Signing in and out ----

    func enterAsCustomer(_ token: String) {
        sessions.signInCustomer(token)
        signedIn()
    }

    /**
     * Someone just signed in to Clerk (a code to their email, Google, a QR, or their phone with the ticket the
     * server gave): one inbox with their accounts' conversations and what organizations write to them, as on the
     * web. `own` is the customer session they already have, from a phone code.
     */
    func enterWithClerk(own: CustomerSession? = nil) async {
        // Clerk sets its session a moment after signing in: the inbox's first calls need its token.
        for _ in 0..<50 {
            if await staffAuth.token() != nil { break }
            try? await Task.sleep(for: .milliseconds(200))
        }
        if let own { setOwnCustomer(.ready(token: own.token, customerId: own.customer.id)) }
        sessions.signInStaff()
        signedIn()
    }

    /** With the server's ticket they are signed in to Clerk too; without it, or if Clerk refuses it, as a customer. */
    func enterWithPhone(_ session: CustomerSession) async {
        if let ticket = session.signInTicket, staffAuth.configured, (try? await staffAuth.signInWithTicket(ticket)) != nil {
            return await enterWithClerk(own: session)
        }
        enterAsCustomer(session.token)
    }

    func setOwnCustomer(_ next: OwnCustomer) {
        let changed = next != ownCustomer
        ownCustomer = next
        if changed { ownRealtime.stop() }
        if next.isReady { ownRealtime.start() }
    }

    /**
     * Exchanges the Clerk session for their customer token (`POST /auth/clerk`), once per session unless `force`
     * (a 401, or the last time failed). `409 phone_required` until they have one.
     */
    func loadOwnCustomer(force: Bool = false) async {
        if let ownExchange { return await ownExchange.value }
        guard isStaff, force || !ownCustomer.isReady else { return }
        let exchange = Task {
            setOwnCustomer(.loading)
            let result: Result<CustomerSession, Error>
            do { result = .success(try await api.clerkCustomerSession()) } catch { result = .failure(error) }
            // Signed out meanwhile: nothing to keep.
            if isStaff { setOwnCustomer(OwnCustomer(result)) }
        }
        ownExchange = exchange
        await exchange.value
        ownExchange = nil
    }

    /**
     * A customer deletes everything Mensaju keeps of them (`DELETE /customers/me`, what the App Store asks apps to
     * offer inside them), then signs out. Throws if the server refused, and nothing changed then.
     */
    func deleteCustomerData() async throws {
        try await api.deleteCustomerData()
        await signOut()
    }

    /** Once at a time: several calls failing with 401 together all ask for it. */
    func signOut() async {
        guard !signingOut, sessions.session != .signedOut else { return }
        signingOut = true
        defer { signingOut = false }
        // While the session can still prove whose token it is; iOS also stops delivering to it.
        if let token = sessions.pushToken { try? await api.unregisterDevice(token) }
        sessions.pushToken = nil
        if AppInfo.push { UIApplication.shared.unregisterForRemoteNotifications() }
        if isStaff { try? await staffAuth.signOut() }
        notifier.clearAll()
        realtime.stop()
        setOwnCustomer(.loading)
        outbox.clear()
        conversations = [:]
        ownConversations = [:]
        opening = nil
        sessions.clear()
    }

    /** A team session whose Clerk sign-in is gone (revoked, signed out on the web) goes back to the login. */
    func checkStaffSession() {
        if isStaff, staffAuth.ready, !staffAuth.signedIn { Task { await signOut() } }
    }

    // ---- Notifications ----

    private func registerForPush() {
        if AppInfo.push { UIApplication.shared.registerForRemoteNotifications() }
    }

    func gotPushToken(_ data: Data) {
        guard sessions.session != .signedOut else { return }
        let token = data.map { String(format: "%02x", $0) }.joined()
        Task {
            do {
                try await api.registerDevice(token)
                sessions.pushToken = token
            } catch { NSLog("Push: could not register this device") }
        }
    }

    /**
     * Without push in this build, a new message from the other side is shown from realtime while the app is open.
     * With it, the server's push does it (and would show it twice).
     */
    private func notify(_ event: RealtimeEvent, own: Bool) {
        guard !AppInfo.push, event.name == "conversation.created" || event.name == "conversation.updated",
              let change = event.decode(ConversationChangedEvent.self), change.messageId != nil else { return }
        // In their own conversations they are the customer.
        let staff = isStaff && !own
        guard change.senderType == (staff ? Side.customer : Side.agent) else { return }
        Task {
            var known = own ? ownConversations[change.conversationId] : conversations[change.conversationId]
            if known == nil { known = try? await (own ? ownApi : api).conversation(change.conversationId) }
            guard let conversation = known, !conversation.muted, !conversation.archived else { return }
            remember(conversation, own: own)
            notifier.show(
                conversationId: conversation.id,
                title: conversationTitle(conversation, staff: staff),
                body: translatePreview(change.lastMessagePreview ?? "", language: appLanguage),
                own: own
            )
        }
    }

    /** `own`: seen as the customer by someone on the team side. */
    func remember(_ conversation: Conversation, own: Bool) {
        if own { ownConversations[conversation.id] = conversation } else { conversations[conversation.id] = conversation }
    }

    /** Asks the server which builds it still serves: at start and whenever the app comes back to the front. */
    func checkVersion() async {
        guard let config = try? await api.appConfig() else { return }
        update = config.ios.map { appUpdate($0, build: AppInfo.build) } ?? .none
    }
}
