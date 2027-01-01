import SwiftUI

/**
 * Who is signed in, their phone, notifications and signing out. What the app doesn't do yet (the organization
 * panel, the account's settings) opens in the web.
 */
struct SettingsView: View {
    private let app = AppModel.shared
    @Environment(\.openURL) private var openURL
    @State private var name: String?
    @State private var phone: String?
    @State private var notifications = false
    @State private var changingPhone = false
    @State private var deleting = false
    @State private var confirmSignOut = false

    private var needsPhone: Bool {
        if app.isStaff, case .needsPhone = app.ownCustomer { return true }
        return false
    }

    var body: some View {
        let staff = app.isStaff
        List {
            Section {
                VStack(alignment: .leading, spacing: 2) {
                    Text(name ?? L(staff ? "team_member" : "customer")).font(.headline)
                    Text(L(staff ? "signed_in_as_team" : "signed_in_with_phone")).font(.footnote).foregroundStyle(Color.gris)
                }
                if !staff || app.ownCustomer.isReady || needsPhone {
                    row("phone", phone ?? L("no_phone"), L(needsPhone ? "confirm_phone_title" : "change_phone_title")) { changingPhone = true }
                }
            }
            Section {
                row("bell", L("notifications"), L(!notifications ? "notifications_off" : AppInfo.push ? "notifications_on" : "notifications_app_open_only")) {
                    openURL(URL(string: UIApplication.openNotificationSettingsURLString)!)
                }
                if staff {
                    row("arrow.up.forward.square", L("open_panel"), L("open_panel_explanation")) { open("/panel") }
                } else {
                    row("arrow.up.forward.square", L("my_data"), L("my_data_explanation")) { open("/account") }
                }
                row("hand.raised", L("privacy_policy")) { open("/privacy") }
            }
            Section {
                if !staff { Button(L("delete_data_button"), role: .destructive) { deleting = true }.foregroundStyle(Color.rojo) }
                Button(L("sign_out"), role: .destructive) { confirmSignOut = true }.foregroundStyle(Color.rojo)
            } footer: {
                Text(verbatim: "\(L("app_name")) \(AppInfo.version) (\(AppInfo.build)) · \(URL(string: AppInfo.baseURL)?.host() ?? "")")
            }
        }
        .navigationTitle(L("settings"))
        .brandBar()
        .task { notifications = await app.notifier.allowed() }
        .task(id: app.ownCustomer.isReady) {
            if staff { name = (try? await app.api.me())?.user.displayName }
            if !staff || app.ownCustomer.isReady { phone = try? await (staff ? app.ownApi : app.api).customerPhone() }
        }
        .sheet(isPresented: $changingPhone) { PhoneSheet(confirming: needsPhone) { phone = $0 } }
        .sheet(isPresented: $deleting) { DeleteDataSheet() }
        .alert(L("sign_out_confirm"), isPresented: $confirmSignOut) {
            Button(L("sign_out"), role: .destructive) { Task { await app.signOut() } }
            Button(L("cancel"), role: .cancel) {}
        }
    }

    private func open(_ path: String) { if let url = URL(string: AppInfo.baseURL + path) { openURL(url) } }

    private func row(_ icon: String, _ title: String, _ detail: String? = nil, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 14) {
                Image(systemName: icon).frame(width: 24).foregroundStyle(Color.acento)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                    if let detail { Text(detail).font(.footnote).foregroundStyle(Color.gris) }
                }
                Spacer()
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/**
 * Moving to another phone, as in `/account` on the web: a code goes to the new number and, once typed, it replaces
 * the old one (`POST /customers/me/phone`), with their customer token on the team side. Someone there without a
 * phone yet confirms their first one instead (`POST /auth/clerk` with the code), and their own conversations appear.
 */
struct PhoneSheet: View {
    /** Decided when it opens: confirming a first phone must not change its steps. */
    @State var confirming: Bool
    let onDone: (String?) -> Void
    private let app = AppModel.shared
    @State private var model = PhoneCode()
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    Text(L(confirming ? "confirm_phone_explanation" : "change_phone_explanation")).font(.subheadline).foregroundStyle(Color.gris)
                    PhoneCodeFields(model: model, label: L(confirming ? "phone" : "new_phone"), action: L("confirm_phone")) { phone, code in
                        model.run {
                            if confirming {
                                let session = try await app.api.clerkCustomerSession(phone: phone, code: code)
                                app.setOwnCustomer(.ready(token: session.token, customerId: session.customer.id))
                                onDone(phone)
                            } else {
                                onDone(try await (app.isStaff ? app.ownApi : app.api).changeCustomerPhone(phone: phone, code: code))
                            }
                            dismiss()
                        }
                    }
                    if let error = model.error { Text(error).foregroundStyle(Color.rojo) }
                    if model.busy { ProgressView() }
                }
                .padding(20)
            }
            .navigationTitle(L(confirming ? "confirm_phone_title" : "change_phone_title"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(L("cancel")) { dismiss() } } }
        }
        .task { await model.load() }
    }
}

/**
 * Deleting a customer's data, as `/account` on the web: what goes and what stays, a box to tick, and then
 * `DELETE /customers/me` and signing out. It can't be undone.
 */
private struct DeleteDataSheet: View {
    @State private var sure = false
    @State private var busy = false
    @State private var error: String?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(L("delete_data_body"))
                    Text(L("delete_data_note")).font(.footnote).foregroundStyle(Color.gris)
                    Toggle(L("delete_data_understand"), isOn: $sure).disabled(busy)
                    if let error { Text(error).foregroundStyle(Color.rojo) }
                    Button(L(busy ? "delete_data_busy" : "delete_data_button"), role: .destructive) { delete() }
                        .buttonStyle(.borderedProminent).tint(.red).controlSize(.large).frame(maxWidth: .infinity)
                        .disabled(!sure || busy)
                }
                .padding(20)
            }
            .navigationTitle(L("delete_data_title"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(L("cancel")) { dismiss() }.disabled(busy) } }
        }
        .interactiveDismissDisabled(busy)
    }

    private func delete() {
        busy = true
        error = nil
        Task {
            do { try await AppModel.shared.deleteCustomerData() } catch {
                // The server refused: the web's sentence. No connection: say so.
                self.error = error is ApiError ? L("delete_data_failed") : errorText(error)
            }
            busy = false
        }
    }
}
