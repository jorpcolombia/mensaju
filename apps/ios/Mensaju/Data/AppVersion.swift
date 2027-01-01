import Foundation

/** What the build was made with (project.yml), read from Info.plist. */
enum AppInfo {
    private static func value(_ key: String) -> String { Bundle.main.object(forInfoDictionaryKey: key) as? String ?? "" }

    static let baseURL = value("MensajuBaseURL")
    static let clerkKey = value("MensajuClerkKey")
    /** Whether this build is signed for push (APNs); the others notify only while open. */
    static let push = value("MensajuPush") == "YES"
    static let version = value("CFBundleShortVersionString")
    static let build = Int(value("CFBundleVersion")) ?? 0
    /** Which build is calling: installed apps lag behind the server, and this is how it can tell. */
    static let userAgent = "Mensaju-iOS/\(version) (\(build))"
}

/** `GET /app-config` (`AppConfigResponse` in packages/shared-types): which builds the server still serves. */
struct AppConfigResponse: Decodable { var ios: IosAppConfig? }

struct IosAppConfig: Decodable {
    @Defaulted var minBuild: Int = 0
    @Defaulted var latestBuild: Int = 0
    var updateUrl: String?
}

/** Whether this build must update (a screen that blocks the app), should (a banner) or is current. */
enum AppUpdate: Equatable {
    case none
    case recommended(URL)
    case required(URL)
}

func updateURL(_ text: String?) -> URL {
    text.flatMap { $0.isEmpty ? nil : URL(string: $0) } ?? URL(string: "https://mensaju.com")!
}

func appUpdate(_ config: IosAppConfig, build: Int) -> AppUpdate {
    let url = updateURL(config.updateUrl)
    if build < config.minBuild { return .required(url) }
    if build < config.latestBuild { return .recommended(url) }
    return .none
}
