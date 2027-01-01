import Foundation

// Mirrors packages/shared-types/src (models.ts, api.ts), written by hand. Only the fields the app uses are
// here; unknown ones are ignored when decoding, so the API can grow freely. What the server may leave out is
// optional or `@Defaulted`: one missing or odd field never loses the whole answer.

/** A field that takes its default when the answer doesn't bring it, or brings something else. */
@propertyWrapper
struct Defaulted<Value: Decodable & Equatable & EmptyValue>: Decodable, Equatable {
    var wrappedValue: Value

    init(wrappedValue: Value) { self.wrappedValue = wrappedValue }

    init(from decoder: Decoder) throws {
        wrappedValue = (try? decoder.singleValueContainer().decode(Value.self)) ?? .empty
    }
}

protocol EmptyValue { static var empty: Self { get } }
extension Bool: EmptyValue { static var empty: Bool { false } }
extension Int: EmptyValue { static var empty: Int { 0 } }
extension Array: EmptyValue { static var empty: [Element] { [] } }
extension Dictionary: EmptyValue { static var empty: [Key: Value] { [:] } }

extension KeyedDecodingContainer {
    func decode<T>(_ type: Defaulted<T>.Type, forKey key: Key) throws -> Defaulted<T> {
        try decodeIfPresent(type, forKey: key) ?? Defaulted(wrappedValue: .empty)
    }
}

/** Which side wrote a message, or reads it: the team of an account, or its customer. */
enum Side {
    static let agent = "agent"
    static let customer = "customer"
}

struct Attachment: Codable, Equatable {
    var type: String
    var s3Key: String
    var mimeType: String
    var sizeBytes: Int
    var durationMs: Double?
    var width: Double?
    var height: Double?
    var fileName: String?
    var waveform: [Double]?
    var url: String?

    var isVoice: Bool { !(waveform ?? []).isEmpty }
}

struct Sticker: Decodable, Equatable {
    var id: String
    var url: String
    var label: String
    /** A KLIPY GIF rather than a sticker: shown larger, on its own size. */
    @Defaulted var gif: Bool = false
    var width: Double?
    var height: Double?
}

struct MessageReply: Decodable, Equatable {
    var messageId: String
    var senderType: String
    var preview: String
}

struct LinkPreview: Decodable, Equatable {
    var url: String
    var title: String?
    var description: String?
    var siteName: String?
}

struct MessageLocation: Decodable, Equatable {
    var latitude: Double
    var longitude: Double
    var name: String?
    var address: String?
}

struct MessageContact: Decodable, Equatable {
    var name: String
    @Defaulted var phones: [String] = []
    @Defaulted var emails: [String] = []
}

struct InteractiveOption: Decodable, Equatable, Identifiable {
    var id: String
    var title: String
    var description: String?
}

struct MessageInteractive: Decodable, Equatable {
    var type: String
    @Defaulted var options: [InteractiveOption] = []
}

struct InteractiveReply: Codable, Equatable {
    var messageId: String
    var optionId: String
}

struct PollOption: Decodable, Equatable, Identifiable {
    var id: String
    var text: String
}

struct MessagePoll: Decodable, Equatable {
    var question: String
    @Defaulted var options: [PollOption] = []
    @Defaulted var multiple: Bool = false
    @Defaulted var votes: [String: [String]] = [:]
}

struct ViewOnce: Decodable, Equatable {
    var type: String
    var viewedAt: String?
}

struct Message: Decodable, Equatable, Identifiable {
    var id: String
    var conversationId: String
    var accountId: String
    var senderType: String
    var text: String?
    @Defaulted var attachments: [Attachment] = []
    var sticker: Sticker?
    var replyTo: MessageReply?
    var linkPreview: LinkPreview?
    var location: MessageLocation?
    var contact: MessageContact?
    @Defaulted var reactions: [String: String] = [:]
    var clientId: String?
    /** `sent`, `delivered` or `read`. */
    var status: String?
    var expiresAt: String?
    var viewOnce: ViewOnce?
    var interactive: MessageInteractive?
    var poll: MessagePoll?
    @Defaulted var forwarded: Bool = false
    @Defaulted var automated: Bool = false
    var editedAt: String?
    var deletedAt: String?
    var createdAt: String
}

struct LastMessage: Decodable, Equatable {
    var senderType: String
    var status: String?
}

struct Conversation: Decodable, Equatable, Identifiable {
    var id: String
    var accountId: String
    var accountName: String?
    var accountAvatarUrl: String?
    var customerId: String
    var customerName: String?
    /** The name the customer gave in their profile (staff only). */
    var customerProfileName: String?
    /** The phone the team wrote to in this thread, if it did (staff only). */
    var customerPhone: String?
    var lastMessageAt: String?
    var lastMessagePreview: String?
    /** In search results, the latest message that contains the search: shown instead of the preview. */
    var matchedText: String?
    var lastMessage: LastMessage?
    @Defaulted var pinned: Bool = false
    @Defaulted var archived: Bool = false
    @Defaulted var muted: Bool = false
    @Defaulted var markedUnread: Bool = false
    @Defaulted var unreadCount: Int = 0
    @Defaulted var requestPending: Bool = false
    @Defaulted var blocked: Bool = false
    var createdAt: String

    var date: String { lastMessageAt ?? createdAt }
    var unread: Bool { unreadCount > 0 || markedUnread }
}

struct User: Decodable, Equatable {
    var id: String
    var displayName: String?
}

struct MyAccount: Decodable, Equatable, Identifiable {
    var id: String
    var name: String
    var ownerType: String
    var avatarUrl: String?
    @Defaulted var permissions: [String] = []

    var canRead: Bool { permissions.contains("messages:read") }
    var canSend: Bool { permissions.contains("messages:send") }
}

struct MeResponse: Decodable, Equatable {
    var user: User
    @Defaulted var accounts: [MyAccount] = []
}

struct Customer: Decodable, Equatable {
    var id: String
    var displayName: String?
}

struct DirectoryEntry: Decodable, Equatable, Identifiable {
    var id: String
    var name: String
    var description: String?
    var avatarUrl: String?
}

// ---- Requests and responses ----

struct ConversationsPage: Decodable {
    var conversations: [Conversation]
    var nextCursor: String?
    var archivedCount: Int?
    var requestCount: Int?
}

struct ConversationResponse: Decodable { var conversation: Conversation }
struct MessagesPage: Decodable { var messages: [Message]; var nextCursor: String? }
struct MessageResponse: Decodable { var message: Message }
struct DirectoryResponse: Decodable { var accounts: [DirectoryEntry] }

struct CustomerRef: Encodable {
    var type: String
    var value: String
    var name: String?
}

struct SendMessageRequest: Encodable {
    var conversationId: String?
    var accountId: String?
    var customer: CustomerRef?
    var text: String?
    var attachments: [Attachment]?
    var viewOnce: Bool?
    var replyToId: String?
    var interactiveReply: InteractiveReply?
    var clientId: String
}

struct PresignRequest: Encodable {
    var mimeType: String
    var sizeBytes: Int
    var type: String
    var conversationId: String
    /** Documents only: the API checks the type against the name's extension. */
    var fileName: String?
}

struct PresignResponse: Decodable { var uploadUrl: String; var s3Key: String }

struct AuthMethods: Decodable, Equatable {
    @Defaulted var otpChannels: [String] = []
    @Defaulted var whatsappLogin: Bool = false
    var captchaSiteKey: String?
}

struct WhatsAppLogin: Decodable, Equatable { var id: String; var code: String; var url: String }
struct ReadyResponse: Decodable { var ready: Bool }

/** `signInTicket`: a Clerk sign-in token for the same person, so whoever enters with their phone is in Clerk too. */
struct CustomerSession: Decodable, Equatable {
    var token: String
    var customer: Customer
    var signInTicket: String?
}

/** `POST /auth/qr/status`: `waiting`, `scanned`, `approved` (with the ticket, once) or `rejected`. */
struct QrLoginStatus: Decodable { var state: String; var signInTicket: String? }
struct CustomerPhone: Decodable { var phone: String? }
struct OpenViewOnceResponse: Decodable { var url: String; var type: String }
struct PollResponse: Decodable { var poll: MessagePoll }
struct ReactionsResponse: Decodable { @Defaulted var reactions: [String: String] = [:] }
struct AttachmentUrl: Decodable { var url: String }

// ---- Realtime ----

/** `conversation.created` / `conversation.updated` on a notifications channel. */
struct ConversationChangedEvent: Decodable {
    var conversationId: String
    var accountId: String
    var messageId: String?
    var senderType: String?
    var lastMessageAt: String?
    var lastMessagePreview: String?
}

struct ConversationIdEvent: Decodable { var conversationId: String; var status: String?; var kind: String? }
struct ReactionEvent: Decodable { var messageId: String; @Defaulted var reactions: [String: String] = [:] }
struct StatusEvent: Decodable { @Defaulted var messageIds: [String] = [] }
struct ExpiredEvent: Decodable { var messageId: String }
