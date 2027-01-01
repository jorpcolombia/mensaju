import Foundation

/**
 * An answer of the API that wasn't 2xx: `code` is its error code (`errorText` turns it into words), `waiting`
 * what `409 phone_required` adds.
 */
struct ApiError: Error, Equatable {
    var status: Int
    var code: String
    var waiting = false
}

/**
 * The REST API of services/api, under `/api`. Every call carries the session of whoever uses the app: a
 * customer's JWT, or a fresh Clerk session token for a member of a team.
 */
@MainActor
final class Api {
    private let token: () async -> String?
    /** Told which token was refused, so an answer to an older one changes nothing. */
    private let onUnauthorized: (String?) -> Void
    /** The server no longer serves this build (`426 app_outdated`); the argument is where to update. */
    private let onOutdated: (String?) -> Void
    private let urlSession: URLSession
    let baseURL: String

    init(
        baseURL: String = AppInfo.baseURL,
        token: @escaping () async -> String?,
        onUnauthorized: @escaping (String?) -> Void = { _ in },
        onOutdated: @escaping (String?) -> Void = { _ in }
    ) {
        self.baseURL = baseURL
        self.token = token
        self.onUnauthorized = onUnauthorized
        self.onOutdated = onOutdated
        let configuration = URLSessionConfiguration.ephemeral
        configuration.httpShouldSetCookies = false
        configuration.httpCookieAcceptPolicy = .never
        configuration.timeoutIntervalForRequest = 30
        urlSession = URLSession(configuration: configuration)
    }

    /** A link the API returns relative to the site (stickers), made absolute. */
    func absolute(_ url: String) -> URL? { URL(string: url.hasPrefix("/") ? baseURL + url : url) }

    func get<T: Decodable>(_ path: String, _ query: [String: String?] = [:]) async throws -> T {
        try decode(await send("GET", path, query: query))
    }

    func call<T: Decodable>(_ method: String, _ path: String, _ body: some Encodable) async throws -> T {
        try decode(await send(method, path, body: JSONEncoder().encode(body)))
    }

    /** For calls whose answer doesn't matter (204, `{ ok: true }`). */
    func run(_ method: String, _ path: String, _ body: some Encodable = [String: String]()) async throws {
        _ = try await send(method, path, body: method == "DELETE" ? nil : JSONEncoder().encode(body))
    }

    private func decode<T: Decodable>(_ data: Data) throws -> T { try JSONDecoder().decode(T.self, from: data) }

    @discardableResult
    func send(_ method: String, _ path: String, query: [String: String?] = [:], body: Data? = nil) async throws -> Data {
        guard var components = URLComponents(string: "\(baseURL)/api\(path)") else { throw URLError(.badURL) }
        let items = query.compactMap { key, value in value.map { URLQueryItem(name: key, value: $0) } }
        if !items.isEmpty {
            components.queryItems = items
            // URLComponents leaves "+" as it is, which servers read as a space (a phone in a search).
            components.percentEncodedQuery = components.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        }
        var request = URLRequest(url: components.url!)
        request.httpMethod = method
        request.httpBody = body
        if body != nil { request.setValue("application/json; charset=utf-8", forHTTPHeaderField: "Content-Type") }
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        // The API remembers the phone's language from it, for notifications and codes.
        request.setValue("lang=\(appLanguage)", forHTTPHeaderField: "Cookie")
        request.setValue(AppInfo.userAgent, forHTTPHeaderField: "User-Agent")
        let auth = await token()
        if let auth { request.setValue("Bearer \(auth)", forHTTPHeaderField: "Authorization") }

        let (data, response) = try await urlSession.data(for: request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            let error = try? JSONDecoder().decode(ErrorBody.self, from: data)
            let code = error?.error ?? "http_\(status)"
            if status == 401 { onUnauthorized(auth) }
            if status == 426, code == "app_outdated" { onOutdated(error?.updateUrl) }
            throw ApiError(status: status, code: code, waiting: error?.details?.waiting ?? error?.waiting ?? false)
        }
        return data
    }

    /** What an API error answers: `{ "error": "code" }`, sometimes with more. */
    private struct ErrorBody: Decodable {
        struct Details: Decodable { var waiting: Bool? }
        var error: String?
        var waiting: Bool?
        var details: Details?
        var updateUrl: String?

        enum CodingKeys: CodingKey { case error, waiting, details, updateUrl }

        init(from decoder: Decoder) throws {
            let values = try decoder.container(keyedBy: CodingKeys.self)
            error = try? values.decode(String.self, forKey: .error)
            waiting = try? values.decode(Bool.self, forKey: .waiting)
            details = try? values.decode(Details.self, forKey: .details)
            updateUrl = try? values.decode(String.self, forKey: .updateUrl)
        }
    }

    /** Puts a file where a presigned link says, telling how much of it is up (0 to 1). */
    func upload(_ file: URL, to url: URL, mimeType: String, progress: @escaping @MainActor (Double) -> Void) async throws {
        var request = URLRequest(url: url, timeoutInterval: 300)
        request.httpMethod = "PUT"
        request.setValue(mimeType, forHTTPHeaderField: "Content-Type")
        let (_, response) = try await urlSession.upload(for: request, fromFile: file, delegate: UploadProgress(progress))
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else { throw ApiError(status: status, code: "upload_failed") }
    }
}

private final class UploadProgress: NSObject, URLSessionTaskDelegate {
    private let report: @MainActor (Double) -> Void

    init(_ report: @escaping @MainActor (Double) -> Void) { self.report = report }

    func urlSession(_ session: URLSession, task: URLSessionTask, didSendBodyData bytesSent: Int64, totalBytesSent: Int64, totalBytesExpectedToSend: Int64) {
        guard totalBytesExpectedToSend > 0 else { return }
        let fraction = Double(totalBytesSent) / Double(totalBytesExpectedToSend)
        let report = report
        Task { @MainActor in report(fraction) }
    }
}
