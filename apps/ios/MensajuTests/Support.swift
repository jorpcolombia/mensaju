import Foundation
@testable import Mensaju

func decode<T: Decodable>(_ json: String, as type: T.Type = T.self) throws -> T {
    try JSONDecoder().decode(type, from: Data(json.utf8))
}

func makeMessage(_ id: String, at createdAt: String = "2026-01-01T00:00:00.000Z", extra: String = "") throws -> Message {
    try decode(#"{"id":"\#(id)","conversationId":"c","accountId":"a","senderType":"agent","createdAt":"\#(createdAt)"\#(extra)}"#)
}

func makeConversation(_ id: String, at date: String, pinned: Bool = false) throws -> Conversation {
    try decode(#"{"id":"\#(id)","accountId":"a","customerId":"k9x1ab","createdAt":"\#(date)","pinned":\#(pinned)}"#)
}
