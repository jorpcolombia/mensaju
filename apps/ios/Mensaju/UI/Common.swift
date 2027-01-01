import SwiftUI

/** A text of Resources/<language>.lproj/Localizable.strings, never written in the code. */
func L(_ key: String, _ arguments: CVarArg...) -> String {
    let text = NSLocalizedString(key, comment: "")
    return arguments.isEmpty ? text : String(format: text, arguments: arguments)
}

/** The language the app is shown in: es, en or pt. The API answers and notifies in it. */
let appLanguage: String = {
    let language = String((Bundle.main.preferredLocalizations.first ?? "es").prefix(2))
    return ["es", "en", "pt"].contains(language) ? language : "es"
}()

/**
 * What a conversation is called: the account for a customer; for the team, the name it gave the customer, else
 * the name in the customer's profile, else the phone the team wrote to, else "Cliente" and the last 4 of the id.
 */
func conversationTitle(_ conversation: Conversation, staff: Bool) -> String {
    if !staff { return conversation.accountName ?? L("app_name") }
    return conversation.customerName ?? conversation.customerProfileName ?? conversation.customerPhone
        ?? L("customer_code", String(conversation.customerId.suffix(4)).uppercased())
}

private let isoWithFraction: ISO8601DateFormatter = {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return formatter
}()
private let isoPlain = ISO8601DateFormatter()

func parseDate(_ iso: String?) -> Date? {
    guard let iso else { return nil }
    return isoWithFraction.date(from: iso) ?? isoPlain.date(from: iso)
}

func formatTime(_ iso: String?) -> String { parseDate(iso)?.formatted(date: .omitted, time: .shortened) ?? "" }

/** The time for today, "Ayer", or the date, like the web's inbox. */
func formatListTime(_ iso: String?) -> String {
    guard let date = parseDate(iso) else { return "" }
    if Calendar.current.isDateInToday(date) { return formatTime(iso) }
    if Calendar.current.isDateInYesterday(date) { return L("yesterday") }
    return date.formatted(date: .numeric, time: .omitted)
}

/** "Hoy", "Ayer" or the full date, for separators inside a thread. */
func formatDay(_ date: Date) -> String {
    if Calendar.current.isDateInToday(date) { return L("today") }
    if Calendar.current.isDateInYesterday(date) { return L("yesterday") }
    return date.formatted(date: .long, time: .omitted)
}

func formatDuration(_ ms: Double) -> String {
    let seconds = Int(ms / 1000)
    return String(format: "%d:%02d", seconds / 60, seconds % 60)
}

/** An API error code as text for people, like apps/web/lib/errors.ts. Unknown codes get a general sentence. */
func errorText(_ error: Error) -> String {
    let code = (error as? ApiError)?.code ?? (error as? StaffAuthError)?.code
    switch code {
    case nil:
        if let error = error as? StaffAuthError { return error.message }
        return L(error is URLError ? "error_network" : "error_generic")
    case "invalid_code", "form_code_incorrect": return L("error_invalid_code")
    case "login_expired", "verification_expired": return L("error_code_expired")
    case "login_taken": return L("error_qr_taken")
    case "phone_in_use": return L("error_phone_in_use")
    case "too_many_attempts", "too_many_requests", "http_429": return L("error_too_many")
    case "captcha_required", "captcha_failed", "captcha_unavailable": return L("error_captcha")
    case "missing_country_code": return L("error_missing_country_code")
    case "unsupported_country_code": return L("error_unsupported_country")
    case "rate_limit_exceeded": return L("error_rate_limit")
    case "daily_messages_exceeded": return L("error_daily_limit")
    case "monthly_contacts_exceeded": return L("error_monthly_limit")
    case "account_blocked_by_you": return L("error_blocked_by_you")
    case "blocked_by_customer": return L("error_blocked_by_customer")
    case "request_pending": return L("error_request_pending")
    case "customer_requests_exceeded": return L("error_customer_requests")
    case "account_blocked": return L("error_account_blocked")
    case "attachment_too_large": return L("error_too_large")
    case "attachment_type_mismatch": return L("error_file_type")
    case "attachment_not_uploaded", "upload_failed": return L("error_upload")
    case "reply_not_found": return L("error_reply_not_found")
    case "too_late": return L("error_too_late")
    case "too_many_pinned": return L("error_too_many_pinned")
    case "already_viewed": return L("error_already_viewed")
    case "not_for_you": return L("error_not_for_you")
    case "only_one_option": return L("error_only_one_option")
    case "sticker_not_available": return L("error_sticker_not_available")
    case "option_not_found": return L("error_option_not_found")
    case "payload_too_large": return L("error_payload_too_large")
    case "invalid_json": return L("error_invalid_json")
    case "form_identifier_exists": return L("error_form_identifier_exists")
    case "signup_rate_limit_exceeded": return L("error_signup_rate_limit")
    case "reverification_cancelled": return L("error_reverification_cancelled")
    case "too_many_searches": return L("error_too_many_searches")
    case "app_outdated": return L("update_required_title")
    case "forbidden", "http_403": return L("error_forbidden")
    case "not_found", "http_404": return L("error_not_found")
    case let code?:
        // Clerk explains its own errors; better that than a bare code.
        if let error = error as? StaffAuthError { return error.message }
        return L("error_with_code", code)
    }
}

/** A screen or window that closed took its request with it: nothing to tell. */
func isCancellation(_ error: Error) -> Bool { error is CancellationError || (error as? URLError)?.code == .cancelled }

// The web's tokens (apps/web/app/globals.css), each with its dark side.
extension Color {
    private init(_ light: UInt32, _ dark: UInt32) {
        func color(_ hex: UInt32) -> UIColor {
            UIColor(red: CGFloat(hex >> 16 & 0xFF) / 255, green: CGFloat(hex >> 8 & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
        }
        self.init(uiColor: UIColor { color($0.userInterfaceStyle == .dark ? dark : light) })
    }

    static let petroleo = Color(0x0F3D3E, 0x0F3D3E)
    static let petroleoClaro = Color(0x1D5A5A, 0x1D5A5A)
    static let mango = Color(0xFFB627, 0xFFB627)
    static let mangoSuave = Color(0xFFE6A8, 0xFFE6A8)
    /** Text on mango, in both themes. */
    static let tintaFija = Color(0x12282A, 0x12282A)
    static let tinta = Color(0x12282A, 0xE6EEEC)
    static let gris = Color(0x4D6467, 0xA9BDBA)
    static let fondo = Color(0xFFFFFF, 0x0B1F20)
    static let niebla = Color(0xEDF3F1, 0x173335)
    static let linea = Color(0xD0DCD8, 0x2F4C4E)
    static let rojo = Color(0xAD2419, 0xFFB4A9)
    static let verde = Color(0x17694A, 0x5FC79B)
    static let burbujaMia = Color(0xD6EFE2, 0x1D5A5A)
    /** Links, icons and buttons on the page's ground. */
    static let acento = Color(0x0F3D3E, 0xFFB627)
}

struct Avatar: View {
    let name: String
    var url: String?
    var size: CGFloat = 48
    var background = Color.petroleo

    var body: some View {
        Circle().fill(background)
            .overlay {
                Text(initials).font(.system(size: size * 0.36, weight: .bold)).foregroundStyle(Color.mango)
            }
            .overlay {
                if let url, let link = URL(string: url) {
                    AsyncImage(url: link) { $0.resizable().scaledToFill() } placeholder: { Color.clear }
                }
            }
            .clipShape(Circle())
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }

    private var initials: String {
        let letters = name.split(whereSeparator: { $0 == " " || $0 == "-" }).prefix(2).compactMap(\.first)
        return letters.isEmpty ? "?" : String(letters).uppercased()
    }
}

/** The button that does what a screen is for. */
struct PrimaryButton: ButtonStyle {
    @Environment(\.isEnabled) private var enabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label.fontWeight(.semibold).frame(maxWidth: .infinity).padding(.vertical, 14).padding(.horizontal, 16)
            .foregroundStyle(Color.tintaFija).background(Color.mango, in: Capsule())
            .opacity(enabled ? (configuration.isPressed ? 0.7 : 1) : 0.4)
    }
}

struct SecondaryButton: ButtonStyle {
    @Environment(\.isEnabled) private var enabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label.fontWeight(.medium).frame(maxWidth: .infinity).padding(.vertical, 13).padding(.horizontal, 16)
            .foregroundStyle(Color.acento).overlay(Capsule().stroke(Color.linea, lineWidth: 1.5))
            .contentShape(Capsule())
            .opacity(enabled ? (configuration.isPressed ? 0.6 : 1) : 0.4)
    }
}

extension View {
    /** A text field as the app draws them. */
    func field() -> some View {
        padding(14).background(Color.niebla, in: RoundedRectangle(cornerRadius: 12))
    }

    func brandBar() -> some View {
        toolbarBackground(Color.petroleo, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbarColorScheme(.dark, for: .navigationBar)
            .navigationBarTitleDisplayMode(.inline)
    }
}
