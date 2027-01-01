import Foundation
import Observation
import SwiftUI

/**
 * Proving a phone with a code by SMS or WhatsApp: to sign in, to change one's phone or to confirm the first one.
 * With a Turnstile key from the server, the check on screen comes before the code goes out.
 */
@MainActor @Observable
final class PhoneCode {
    private(set) var methods: AuthMethods?
    var phone = ""
    var channel = "whatsapp"
    private(set) var sentTo: String?
    var code = "" { didSet { if code != digits(code) { code = digits(code) } } }
    /** The Turnstile check is on screen, waiting to give a token. */
    var captchaPending = false
    private(set) var busy = false
    var error: String?

    var canSend: Bool { !busy && phone.filter(\.isNumber).count >= 7 && !(methods?.otpChannels ?? []).isEmpty }
    var canVerify: Bool { !busy && code.count >= 4 }

    private func digits(_ text: String) -> String { String(text.filter { ("0"..."9").contains($0) }.prefix(8)) }

    func load() async {
        do {
            let methods = try await AppModel.shared.api.authMethods()
            self.methods = methods
            if !methods.otpChannels.contains(channel) { channel = methods.otpChannels.first ?? "sms" }
        } catch { if !isCancellation(error) { self.error = errorText(error) } }
    }

    /** One thing at a time, with what went wrong under it. */
    func run(_ work: @escaping () async throws -> Void) {
        guard !busy else { return }
        busy = true
        error = nil
        Task {
            do { try await work() } catch { if !isCancellation(error) { self.error = errorText(error) } }
            busy = false
        }
    }

    func request() {
        if methods?.captchaSiteKey != nil {
            error = nil
            captchaPending = true
        } else {
            send(nil)
        }
    }

    func captcha(_ token: String?) {
        captchaPending = false
        if let token { send(token) } else { error = L("error_captcha") }
    }

    private func send(_ captchaToken: String?) {
        run { [self] in
            let number = phone.trimmingCharacters(in: .whitespaces)
            try await AppModel.shared.api.requestCode(channel: channel, phone: number, captchaToken: captchaToken)
            sentTo = number
            code = ""
        }
    }

    func changePhone() {
        sentTo = nil
        code = ""
        error = nil
    }
}

/** The phone, then the code that reached it. */
struct PhoneCodeFields: View {
    @Bindable var model: PhoneCode
    var label = L("phone")
    var action = L("enter")
    let onCode: (_ phone: String, _ code: String) -> Void

    var body: some View {
        VStack(spacing: 12) {
            if let sentTo = model.sentTo {
                Text(L("code_sent_to", sentTo)).multilineTextAlignment(.center)
                CodeField(text: $model.code)
                Button(action) { onCode(sentTo, model.code) }.buttonStyle(PrimaryButton()).disabled(!model.canVerify)
                Button(L("change_number")) { model.changePhone() }
            } else {
                TextField(label, text: $model.phone, prompt: Text(verbatim: "+57 300 123 4567"))
                    .keyboardType(.phonePad).textContentType(.telephoneNumber).field()
                    .accessibilityLabel(label)
                if let channels = model.methods?.otpChannels, channels.count > 1 {
                    HStack {
                        Text(L("send_code_by")).font(.footnote)
                        Picker("", selection: $model.channel) {
                            ForEach(channels, id: \.self) { Text(verbatim: $0 == "sms" ? "SMS" : "WhatsApp").tag($0) }
                        }
                        .pickerStyle(.segmented)
                    }
                }
                Button(L("send_code")) { model.request() }.buttonStyle(PrimaryButton()).disabled(!model.canSend)
            }
        }
        .sheet(isPresented: $model.captchaPending) {
            if let key = model.methods?.captchaSiteKey { TurnstileSheet(siteKey: key) { model.captcha($0) } }
        }
    }
}

struct CodeField: View {
    @Binding var text: String

    var body: some View {
        TextField(L("code"), text: $text).keyboardType(.numberPad).textContentType(.oneTimeCode).multilineTextAlignment(.center)
            .font(.title2.monospacedDigit()).field()
    }
}
