import Observation
import SwiftUI
import UIKit

/**
 * The one door of `/login`, as in apps/web/components/CustomerLogin.tsx, the same for people and teams: their
 * phone (a code by SMS or WhatsApp, or writing to Mensaju's WhatsApp), a code to their email, Google, or the QR
 * the web shows in `/account`. Whichever way, they end up signed in to Clerk when the server allows it.
 */
@MainActor @Observable
final class LoginModel {
    @ObservationIgnored private let app = AppModel.shared
    let phone = PhoneCode()
    private(set) var whatsApp: WhatsAppLogin?
    /** The QR was scanned: waiting for the web to let this phone in. */
    private(set) var qrWaiting = false
    var email = ""
    private(set) var emailCodeSent = false
    var emailCode = ""
    @ObservationIgnored private var polling: Task<Void, Never>?

    func verifyPhone(_ number: String, _ code: String) {
        phone.run { [app] in await app.enterWithPhone(try await app.api.verifyCode(phone: number, code: code)) }
    }

    /** Asks every 2 seconds until `check` says it is done. */
    private func poll(_ check: @escaping () async throws -> Bool) {
        polling?.cancel()
        polling = Task {
            do {
                repeat { try await Task.sleep(for: .seconds(2)) } while try await !check()
            } catch { if !isCancellation(error) { phone.error = errorText(error) } }
            guard !Task.isCancelled else { return }
            whatsApp = nil
            qrWaiting = false
        }
    }

    /** Signing in by writing a code to Mensaju's WhatsApp, which then lets this phone in. */
    func startWhatsApp() {
        phone.run { [self] in
            let login = try await app.api.startWhatsAppLogin()
            whatsApp = login
            poll { [app] in
                guard try await app.api.whatsAppLoginReady(login.id) else { return false }
                await app.enterWithPhone(try await app.api.finishWhatsAppLogin(login.id))
                return true
            }
        }
    }

    /** Tells the server what QR was scanned, and waits until the person lets this phone in from the web. */
    func scanned(_ raw: String) {
        guard let secret = qrSecret(raw) else {
            phone.error = L("qr_not_ours")
            return
        }
        phone.run { [self] in
            try await app.api.scanQrLogin(secret: secret, device: UIDevice.current.name)
            qrWaiting = true
            poll { [self] in
                let status = try await app.api.qrLoginStatus(secret)
                if status.state == "rejected" {
                    phone.error = L("qr_rejected")
                    return true
                }
                guard let ticket = status.signInTicket else { return false }
                try await app.staffAuth.signInWithTicket(ticket)
                await app.enterWithClerk()
                return true
            }
        }
    }

    func stopWaiting() {
        polling?.cancel()
        whatsApp = nil
        qrWaiting = false
    }

    func sendEmailCode() {
        phone.run { [self] in
            try await app.staffAuth.sendEmailCode(email.trimmingCharacters(in: .whitespaces))
            emailCodeSent = true
            emailCode = ""
        }
    }

    func verifyEmailCode() {
        phone.run { [self] in
            try await app.staffAuth.verifyEmailCode(emailCode.trimmingCharacters(in: .whitespaces))
            await app.enterWithClerk()
        }
    }

    func changeEmail() {
        emailCodeSent = false
        emailCode = ""
        phone.error = nil
    }

    func signInWithGoogle() {
        phone.run { [app] in
            try await app.staffAuth.signInWithGoogle()
            if app.staffAuth.signedIn { await app.enterWithClerk() }
        }
    }
}

struct LoginView: View {
    @State private var model = LoginModel()
    @State private var scanning = false
    @Environment(\.openURL) private var openURL

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                Image("Logo").resizable().frame(width: 88, height: 88).clipShape(RoundedRectangle(cornerRadius: 20)).accessibilityHidden(true)
                Text(L("app_name")).font(.largeTitle.bold())
                Text(L("login_subtitle")).foregroundStyle(Color.gris).multilineTextAlignment(.center).padding(.bottom, 12)
                if model.qrWaiting {
                    waiting(L("qr_confirm_on_web"))
                } else if let login = model.whatsApp {
                    whatsApp(login)
                } else if model.emailCodeSent {
                    emailCode
                } else {
                    ways
                }
                if let error = model.phone.error { Text(error).foregroundStyle(Color.rojo).multilineTextAlignment(.center) }
                if model.phone.busy { ProgressView() }
            }
            .padding(24)
            .frame(maxWidth: 480)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .task { if model.phone.methods == nil { await model.phone.load() } }
        .onDisappear { model.stopWaiting() }
        .sheet(isPresented: $scanning) {
            QrScannerSheet { raw in
                scanning = false
                model.scanned(raw)
            }
        }
    }

    /** The phone first, then a QR from the web, an email code or Google, which need Clerk. */
    @ViewBuilder private var ways: some View {
        let choosing = model.phone.sentTo == nil
        if choosing, model.phone.methods?.whatsappLogin == true {
            Button(L("login_with_whatsapp")) { model.startWhatsApp() }.buttonStyle(SecondaryButton()).disabled(model.phone.busy)
            divider("or_get_a_code")
        }
        PhoneCodeFields(model: model.phone) { model.verifyPhone($0, $1) }
        if choosing, AppModel.shared.staffAuth.configured {
            divider("login_other_ways")
            Button(L("login_with_qr")) { scanning = true }.buttonStyle(SecondaryButton())
            TextField(L("email"), text: $model.email).keyboardType(.emailAddress).textContentType(.emailAddress)
                .textInputAutocapitalization(.never).autocorrectionDisabled().field()
            if model.email.contains("@") {
                Button(L("send_code")) { model.sendEmailCode() }.buttonStyle(PrimaryButton()).disabled(model.phone.busy)
            }
            Button(L("login_with_google")) { model.signInWithGoogle() }.buttonStyle(SecondaryButton()).disabled(model.phone.busy)
        }
    }

    private func divider(_ key: String) -> some View {
        HStack {
            Rectangle().fill(Color.linea).frame(height: 1)
            Text(L(key)).font(.footnote).foregroundStyle(Color.gris).fixedSize()
            Rectangle().fill(Color.linea).frame(height: 1)
        }
        .padding(.vertical, 4)
    }

    private func waiting(_ text: String) -> some View {
        VStack(spacing: 14) {
            Text(text).multilineTextAlignment(.center)
            ProgressView()
            Button(L("cancel")) { model.stopWaiting() }
        }
        .padding(20).frame(maxWidth: .infinity).background(Color.niebla, in: RoundedRectangle(cornerRadius: 16))
    }

    private func whatsApp(_ login: WhatsAppLogin) -> some View {
        VStack(spacing: 14) {
            Text(L("whatsapp_login_instructions")).multilineTextAlignment(.center)
            Text(login.code).font(.largeTitle.bold().monospaced()).textSelection(.enabled)
            Button(L("open_whatsapp")) { if let url = URL(string: login.url) { openURL(url) } }.buttonStyle(PrimaryButton())
            waiting(L("whatsapp_login_waiting"))
        }
    }

    private var emailCode: some View {
        VStack(spacing: 12) {
            Text(L("code_sent_to", model.email)).multilineTextAlignment(.center)
            CodeField(text: $model.emailCode)
            Button(L("enter")) { model.verifyEmailCode() }.buttonStyle(PrimaryButton()).disabled(model.phone.busy || model.emailCode.count < 6)
            Button(L("change_email")) { model.changeEmail() }
        }
    }
}
