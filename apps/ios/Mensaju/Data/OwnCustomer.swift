import Foundation

/**
 * The person signed in to Clerk as a customer: what organizations write to them, which the team inbox shows
 * beside the conversations of their accounts, as `useOwnCustomer` does in the web (apps/web/lib/ownCustomer.ts).
 */
enum OwnCustomer: Equatable {
    case loading
    case failed
    /** Until they have a verified phone; `waiting` when organizations already wrote to their email. */
    case needsPhone(waiting: Bool)
    case ready(token: String, customerId: String)

    var token: String? {
        if case let .ready(token, _) = self { return token }
        return nil
    }

    var isReady: Bool { token != nil }

    /** What `POST /auth/clerk` answered, as the state the inbox shows. */
    init(_ result: Result<CustomerSession, Error>) {
        switch result {
        case let .success(session): self = .ready(token: session.token, customerId: session.customer.id)
        case let .failure(error as ApiError) where error.code == "phone_required": self = .needsPhone(waiting: error.waiting)
        case .failure: self = .failed
        }
    }
}
