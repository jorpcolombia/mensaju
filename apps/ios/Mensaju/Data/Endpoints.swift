import Foundation

// The routes of services/api the app uses, in one place. Paths are relative to /api.

/** What one person decides about a conversation; only what is set travels. */
struct Preferences: Encodable {
    var pinned: Bool?
    var archived: Bool?
    var muted: Bool?
    var unread: Bool?
}

private struct ConversationIds: Encodable { var conversationIds: [String] }
private struct OptionIds: Encodable { var optionIds: [String] }

extension Api {
    func appConfig() async throws -> AppConfigResponse { try await get("/app-config") }

    // ---- Signing in ----

    func authMethods() async throws -> AuthMethods { try await get("/auth/methods") }

    func requestCode(channel: String, phone: String, captchaToken: String?) async throws {
        var body = ["channel": channel, "phone": phone]
        body["captchaToken"] = captchaToken
        try await run("POST", "/auth/otp/request", body)
    }

    func verifyCode(phone: String, code: String) async throws -> CustomerSession {
        try await call("POST", "/auth/otp/verify", ["phone": phone, "code": code])
    }

    func startWhatsAppLogin() async throws -> WhatsAppLogin { try await call("POST", "/auth/whatsapp/start", [String: String]()) }

    func whatsAppLoginReady(_ id: String) async throws -> Bool {
        let answer: ReadyResponse = try await call("POST", "/auth/whatsapp/status", ["id": id])
        return answer.ready
    }

    func finishWhatsAppLogin(_ id: String) async throws -> CustomerSession {
        try await call("POST", "/auth/otp/verify", ["whatsappLoginId": id])
    }

    /** The customer session of whoever is signed in to Clerk; `409 phone_required` until they have a phone. */
    func clerkCustomerSession() async throws -> CustomerSession { try await call("POST", "/auth/clerk", [String: String]()) }

    /** The same, proving the phone they don't have yet with `code` (sent by `requestCode`): it becomes theirs. */
    func clerkCustomerSession(phone: String, code: String) async throws -> CustomerSession {
        try await call("POST", "/auth/clerk", ["phone": phone, "code": code])
    }

    /** The app scanned the QR the web shows in `/account` (`secret` is what follows `#` in it). */
    func scanQrLogin(secret: String, device: String) async throws {
        try await run("POST", "/auth/qr/scan", ["secret": secret, "device": device])
    }

    func qrLoginStatus(_ secret: String) async throws -> QrLoginStatus { try await call("POST", "/auth/qr/status", ["secret": secret]) }

    func me() async throws -> MeResponse { try await get("/users/me") }

    // ---- The customer's own phone and data ----

    func customerPhone() async throws -> String? {
        let answer: CustomerPhone = try await get("/customers/me/phone")
        return answer.phone
    }

    /** Replaces their phone with `phone`, once `code` (sent by `requestCode`) proves it. */
    func changeCustomerPhone(phone: String, code: String) async throws -> String? {
        let answer: CustomerPhone = try await call("POST", "/customers/me/phone", ["phone": phone, "code": code])
        return answer.phone
    }

    /** Deletes the customer and their conversations, as `/account` on the web; their sessions stop working at once. */
    func deleteCustomerData() async throws { try await run("DELETE", "/customers/me") }

    // ---- Conversations ----

    func conversations(before: String? = nil, accountId: String? = nil, q: String? = nil, archived: Bool = false, requests: Bool = false) async throws -> ConversationsPage {
        try await get("/conversations", [
            "before": before,
            "accountId": accountId,
            "q": q,
            "archived": archived ? "true" : nil,
            "requests": requests ? "true" : nil,
        ])
    }

    func conversation(_ id: String) async throws -> Conversation {
        let answer: ConversationResponse = try await get("/conversations/\(id)")
        return answer.conversation
    }

    func startConversation(accountId: String) async throws -> Conversation {
        let answer: ConversationResponse = try await call("POST", "/conversations", ["accountId": accountId])
        return answer.conversation
    }

    func setPreferences(_ id: String, _ preferences: Preferences) async throws {
        try await run("PUT", "/conversations/\(id)/preferences", preferences)
    }

    func renameCustomer(_ id: String, name: String?) async throws {
        // A nil value travels as null: it takes the name away.
        try await run("PATCH", "/conversations/\(id)", ["customerName": name] as [String: String?])
    }

    func acceptRequest(_ id: String) async throws -> Conversation {
        let answer: ConversationResponse = try await call("POST", "/conversations/\(id)/accept", [String: String]())
        return answer.conversation
    }

    func setBlocked(_ id: String, _ blocked: Bool) async throws { try await run(blocked ? "POST" : "DELETE", "/conversations/\(id)/block") }

    func markRead(_ id: String) async throws { try await run("POST", "/conversations/\(id)/read") }

    func markDelivered(_ ids: [String]) async throws {
        if !ids.isEmpty { try await run("POST", "/conversations/delivered", ConversationIds(conversationIds: ids)) }
    }

    func typing(_ id: String, kind: String = "text") async throws { try await run("POST", "/conversations/\(id)/typing", ["kind": kind]) }

    func directory() async throws -> [DirectoryEntry] {
        let answer: DirectoryResponse = try await get("/accounts/directory")
        return answer.accounts
    }

    // ---- Messages ----

    func messages(_ conversationId: String, before: String? = nil) async throws -> MessagesPage {
        try await get("/conversations/\(conversationId)/messages", ["before": before, "limit": "50"])
    }

    func send(_ request: SendMessageRequest) async throws -> Message {
        let answer: MessageResponse = try await call("POST", "/messages", request)
        return answer.message
    }

    func edit(_ id: String, text: String) async throws -> Message {
        let answer: MessageResponse = try await call("PATCH", "/messages/\(id)", ["text": text])
        return answer.message
    }

    func deleteForEveryone(_ id: String) async throws { try await run("DELETE", "/messages/\(id)") }

    func react(_ id: String, emoji: String?) async throws -> [String: String] {
        let answer: ReactionsResponse = try await call("PUT", "/messages/\(id)/reaction", ["emoji": emoji] as [String: String?])
        return answer.reactions
    }

    func vote(_ id: String, optionIds: [String]) async throws -> MessagePoll {
        let answer: PollResponse = try await call("POST", "/messages/\(id)/vote", OptionIds(optionIds: optionIds))
        return answer.poll
    }

    func openViewOnce(_ id: String) async throws -> OpenViewOnceResponse { try await call("POST", "/messages/\(id)/open", [String: String]()) }

    func presign(_ request: PresignRequest) async throws -> PresignResponse { try await call("POST", "/attachments/presign", request) }

    func attachmentUrl(conversationId: String, s3Key: String) async throws -> String {
        let answer: AttachmentUrl = try await get("/attachments/url", ["conversationId": conversationId, "s3Key": s3Key])
        return answer.url
    }

    // ---- Devices and realtime ----

    func registerDevice(_ token: String) async throws { try await run("POST", "/devices/register", ["platform": "ios", "token": token]) }

    func unregisterDevice(_ token: String) async throws { try await run("POST", "/devices/unregister", ["token": token]) }

    /** The Ably token request for one conversation, or (nil, which travels as null) for the notification channels only. */
    func ablyTokenRequest(conversationId: String?) async throws -> String {
        let data = try await send("POST", "/ably/token", body: JSONEncoder().encode(["conversationId": conversationId]))
        return String(decoding: data, as: UTF8.self)
    }
}
