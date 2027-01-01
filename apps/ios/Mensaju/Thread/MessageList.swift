import Foundation

/**
 * The messages on screen with `incoming` merged in, as the web's `lib/messageList.ts`: merged by id, never
 * replaced (a page, a realtime event or a send's answer each bring some), oldest first. A copy that came
 * without download links (realtime) keeps the links the list already had.
 */
func mergeMessages(_ current: [Message], _ incoming: [Message]) -> [Message] {
    if incoming.isEmpty { return current }
    var byId = Dictionary(current.map { ($0.id, $0) }, uniquingKeysWith: { _, last in last })
    for var message in incoming {
        if let old = byId[message.id] {
            for index in message.attachments.indices where message.attachments[index].url == nil {
                message.attachments[index].url = old.attachments.first { $0.s3Key == message.attachments[index].s3Key }?.url
            }
        }
        byId[message.id] = message
    }
    return byId.values.sorted { ($0.createdAt, $0.id) < ($1.createdAt, $1.id) }
}

// EDIT_WINDOW_MS and DELETE_WINDOW_MS of packages/shared-types/src/limits.ts (androidParity.test.ts checks them).
let editWindowMs = 15 * 60 * 1000
let deleteWindowMs = 48 * 60 * 60 * 1000

/** Whether `message` was sent at most `windowMs` ago. */
func withinWindow(_ message: Message, _ windowMs: Int, now: Date = .now) -> Bool {
    guard let at = parseDate(message.createdAt) else { return false }
    return now.timeIntervalSince(at) * 1000 < Double(windowMs)
}
