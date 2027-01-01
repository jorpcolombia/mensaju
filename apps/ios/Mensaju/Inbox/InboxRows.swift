import Foundation

/**
 * A row of the inbox: a conversation of one of their accounts (`own` false, they answer as the team), or one
 * where they are the customer (`own`), as `InboxRow` of apps/web/lib/conversationList.ts.
 */
struct InboxRow: Equatable, Identifiable {
    var conversation: Conversation
    var own: Bool

    /** Unique in the list: the same conversation can be on both sides when they write to themselves. */
    var id: String { Self.key(conversation.id, own: own) }

    static func key(_ id: String, own: Bool) -> String { (own ? "customer:" : "agent:") + id }
}

/** One list of a side, a page at a time: `more` while it has pages left. */
struct InboxPart {
    var list: [Conversation]
    var more: Bool

    fileprivate var oldest: String { list.last { !$0.pinned }?.date ?? "" }
}

/**
 * Both lists in one, the pinned first, as `combineInboxes` in the web. Each is loaded a page at a time, so
 * while one has more pages, the other's rows older than its last one wait for them, or they would show out of
 * order.
 */
func combineInboxes(team: InboxPart, own: InboxPart) -> [InboxRow] {
    func rows(_ part: InboxPart, _ other: InboxPart, _ isOwn: Bool) -> [InboxRow] {
        part.list
            .filter { $0.pinned || !other.more || $0.date >= other.oldest }
            .map { InboxRow(conversation: $0, own: isOwn) }
    }
    let all = rows(team, own, false) + rows(own, team, true)
    return all.filter(\.conversation.pinned)
        + all.filter { !$0.conversation.pinned }.sorted { $0.conversation.date > $1.conversation.date }
}

/** Pinned first, then the latest. */
func sortedInbox(_ list: [Conversation]) -> [Conversation] {
    list.sorted { $0.pinned == $1.pinned ? $0.date > $1.date : $0.pinned }
}
