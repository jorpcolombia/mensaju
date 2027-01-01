import AuthenticationServices
import ClerkKit
import Foundation

/** Why Clerk said no, in its own words. */
struct StaffAuthError: Error {
    var message: String
    var code: String?
}

/**
 * Members of a team sign in with Clerk, the same app the web uses (`/login`): a code sent to their email, or
 * Google. The Clerk instance must have its Native API on. The only file that touches Clerk's SDK.
 */
@MainActor
final class StaffAuth {
    let configured = !AppInfo.clerkKey.isEmpty
    private var pendingSignIn: SignIn?
    private var pendingSignUp: SignUp?

    init() {
        if configured { Clerk.configure(publishableKey: AppInfo.clerkKey) }
    }

    /** Whether Clerk already knows if someone is signed in (observed by the views that read it). */
    var ready: Bool { !configured || Clerk.shared.isLoaded }
    var signedIn: Bool { configured && Clerk.shared.session != nil }

    /** Clerk's errors as ours; someone who closed Google's window is no error. */
    private func clerk<T>(_ work: () async throws -> T) async throws -> T {
        do {
            return try await work()
        } catch let error as ClerkAPIError {
            throw StaffAuthError(message: error.longMessage ?? error.message ?? error.code, code: error.code)
        } catch let error as ASWebAuthenticationSessionError where error.code == .canceledLogin {
            throw CancellationError()
        }
    }

    /** Sends a code to the email; someone without an account gets one created. */
    func sendEmailCode(_ email: String) async throws {
        pendingSignIn = nil
        pendingSignUp = nil
        do {
            pendingSignIn = try await clerk { try await Clerk.shared.auth.signInWithEmailCode(emailAddress: email) }
        } catch let error as StaffAuthError where error.code == "form_identifier_not_found" {
            pendingSignUp = try await clerk { try await Clerk.shared.auth.signUp(emailAddress: email).sendEmailCode() }
        }
    }

    func verifyEmailCode(_ code: String) async throws {
        if let signIn = pendingSignIn {
            let done = try await clerk { try await signIn.verifyCode(code) }
            guard done.status == .complete else { throw StaffAuthError(message: "Sign-in not complete: \(done.status)") }
            return
        }
        guard let signUp = pendingSignUp else { throw StaffAuthError(message: "No code was sent") }
        let done = try await clerk { try await signUp.verifyEmailCode(code) }
        guard done.status == .complete else { throw StaffAuthError(message: "Sign-up not complete: \(done.status)") }
    }

    /** A sign-in token made by Clerk's backend, which the server gives to whoever proved their phone or a QR. */
    func signInWithTicket(_ ticket: String) async throws {
        try? await signOut() // Clerk refuses a second sign-in while one is open.
        let signIn = try await clerk { try await Clerk.shared.auth.signInWithTicket(ticket) }
        guard signIn.status == .complete else { throw StaffAuthError(message: "Sign-in not complete: \(signIn.status)") }
    }

    func signInWithGoogle() async throws {
        _ = try await clerk { try await Clerk.shared.auth.signInWithOAuth(provider: .google) }
    }

    /** A session token for the API; Clerk keeps it fresh and caches it. */
    func token() async -> String? {
        guard signedIn else { return nil }
        return try? await Clerk.shared.auth.getToken()
    }

    func signOut() async throws {
        if signedIn { try await Clerk.shared.auth.signOut() }
    }
}
