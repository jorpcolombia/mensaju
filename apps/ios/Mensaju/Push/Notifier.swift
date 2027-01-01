import Foundation
import UIKit
import UserNotifications

/**
 * Notifications. With a build signed for push (`AppInfo.push`), the server's arrive through APNs, also with the
 * app closed. Without it, the app shows its own from realtime, while it is open.
 */
@MainActor
final class Notifier: NSObject, UNUserNotificationCenterDelegate {
    /** A notification was tapped: the conversation to open, and whether it is their own (they are the customer). */
    var onOpen: (String, Bool) -> Void = { _, _ in }
    /** The conversation on screen: nothing to notify about it. */
    var onScreen: String?
    private let center = UNUserNotificationCenter.current()

    func start() { center.delegate = self }

    /** Asks the first time; then iOS remembers the answer. */
    func ask() async { _ = try? await center.requestAuthorization(options: [.alert, .sound, .badge]) }

    func allowed() async -> Bool { await center.notificationSettings().authorizationStatus == .authorized }

    func show(conversationId: String, title: String, body: String, own: Bool) {
        guard conversationId != onScreen else { return }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        content.threadIdentifier = conversationId
        content.userInfo = ["conversationId": conversationId, "own": own]
        center.add(UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil))
    }

    /** The conversation was opened: what it notified is read. */
    func clear(_ conversationId: String) async {
        let ids = await center.deliveredNotifications()
            .filter { Self.target($0.request.content.userInfo)?.id == conversationId }
            .map(\.request.identifier)
        center.removeDeliveredNotifications(withIdentifiers: ids)
    }

    func clearAll() { center.removeAllDeliveredNotifications() }

    /** Ours say whether it is their own conversation; a push says so by its web link. */
    nonisolated private static func target(_ info: [AnyHashable: Any]) -> (id: String, own: Bool)? {
        guard let id = info["conversationId"] as? String else { return nil }
        return (id, info["own"] as? Bool ?? (info["url"] as? String)?.contains("/received/") ?? false)
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        let id = Self.target(notification.request.content.userInfo)?.id
        return await MainActor.run { id != nil && id == onScreen ? [] : [.banner, .list, .sound] }
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        guard let target = Self.target(response.notification.request.content.userInfo) else { return }
        await MainActor.run { onOpen(target.id, target.own) }
    }
}
