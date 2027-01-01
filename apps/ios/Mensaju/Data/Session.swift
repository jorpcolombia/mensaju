import Foundation
import Observation
import Security

/**
 * Who uses the app on this phone. A customer holds the JWT our backend signed (30 days), kept in the Keychain;
 * a member of a team is signed in with Clerk, which keeps its own session, so here only the choice is kept.
 */
enum Session: Hashable {
    case signedOut
    case customer(token: String)
    case staff
}

@MainActor @Observable
final class SessionStore {
    private(set) var session: Session = .signedOut
    private let defaults = UserDefaults.standard

    init() {
        switch defaults.string(forKey: "sessionMode") {
        case "customer": session = Keychain.read().map { .customer(token: $0) } ?? .signedOut
        case "staff": session = .staff
        // The Keychain outlives the app: a token left by an install since deleted signs nobody in.
        default: Keychain.delete()
        }
    }

    func signInCustomer(_ token: String) {
        Keychain.write(token)
        defaults.set("customer", forKey: "sessionMode")
        session = .customer(token: token)
    }

    func signInStaff() {
        Keychain.delete()
        defaults.set("staff", forKey: "sessionMode")
        session = .staff
    }

    func clear() {
        Keychain.delete()
        defaults.removeObject(forKey: "sessionMode")
        session = .signedOut
    }

    /** The push token this phone registered, to unregister it when signing out. */
    var pushToken: String? {
        get { defaults.string(forKey: "pushToken") }
        set { defaults.set(newValue, forKey: "pushToken") }
    }
}

/** The customer's token, readable only on this phone (never in a backup) once it was unlocked after starting. */
enum Keychain {
    private static var query: [CFString: Any] {
        [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: Bundle.main.bundleIdentifier ?? "mensaju",
            kSecAttrAccount: "customerToken",
        ]
    }

    static func write(_ value: String) {
        delete()
        var item = query
        item[kSecValueData] = Data(value.utf8)
        item[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(item as CFDictionary, nil)
    }

    static func read() -> String? {
        var item = query
        item[kSecReturnData] = true
        var result: AnyObject?
        guard SecItemCopyMatching(item as CFDictionary, &result) == errSecSuccess, let data = result as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    static func delete() { SecItemDelete(query as CFDictionary) }
}
