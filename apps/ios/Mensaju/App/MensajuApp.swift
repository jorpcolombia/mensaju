import SwiftUI
import UIKit

@main
struct MensajuApp: App {
    @UIApplicationDelegateAdaptor private var delegate: AppDelegate
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            RootView()
                .tint(Color.acento)
                .foregroundStyle(Color.tinta)
        }
        .onChange(of: phase, initial: true) { _, phase in
            // A build can be retired while the app is in the background.
            if phase == .active { Task { await AppModel.shared.checkVersion() } }
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        AppModel.shared.start()
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        AppModel.shared.gotPushToken(token)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NSLog("Push: \(error.localizedDescription)")
    }
}

/** What opens from the inbox. */
enum Route: Hashable {
    /** `own`: they are the customer there. */
    case thread(id: String, own: Bool)
    case directory
    case newConversation
    case settings
}

/** Signed out: the login. Signed in: the inbox and what opens from it. */
struct RootView: View {
    private let app = AppModel.shared

    var body: some View {
        Group {
            if case let .required(url) = app.update {
                // A build the server no longer serves: only the way to update, signed in or not.
                UpdateRequiredView(url: url)
            } else if app.sessions.session == .signedOut {
                LoginView()
            } else if app.isStaff, !app.staffAuth.ready {
                ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                // A new session starts from the inbox, with its own screens' state.
                SignedInView().id(app.sessions.session)
            }
        }
        .background(Color.fondo.ignoresSafeArea())
        .onChange(of: app.staffAuth.ready && !app.staffAuth.signedIn, initial: true) { app.checkStaffSession() }
    }
}

private struct SignedInView: View {
    private let app = AppModel.shared
    @State private var path: [Route] = []
    @State private var inbox = InboxModel()

    var body: some View {
        NavigationStack(path: $path) {
            InboxView(model: inbox, path: $path)
                .navigationDestination(for: Route.self) { route in
                    switch route {
                    case let .thread(id, own): ThreadView(conversationId: id, own: own).id(id)
                    case .directory: DirectoryView { open($0, own: app.isStaff) }
                    case .newConversation: NewConversationView(accounts: inbox.sendableAccounts, preselected: inbox.accountId) { open($0, own: false) }
                    case .settings: SettingsView()
                    }
                }
        }
        .task {
            inbox.start()
            await app.notifier.ask()
        }
        .onDisappear { inbox.stop() }
        .onChange(of: app.opening?.id, initial: true) {
            guard let target = app.opening else { return }
            app.opening = nil
            open(target.id, own: target.own ?? (app.isStaff && app.ownConversations[target.id] != nil))
        }
    }

    /** In place of whatever was open over the inbox. */
    private func open(_ id: String, own: Bool) { path = [.thread(id: id, own: own)] }
}
