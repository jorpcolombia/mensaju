import SwiftUI

/**
 * A customer chooses a verified account to write to (the directory of the web's inbox). On the team side they
 * write as themselves, with their customer token.
 */
struct DirectoryView: View {
    let onOpen: (String) -> Void
    private let app = AppModel.shared
    @State private var accounts: [DirectoryEntry]?
    @State private var error: String?
    @State private var filter = ""
    @State private var busy = false

    private var api: Api { app.isStaff ? app.ownApi : app.api }

    private var shown: [DirectoryEntry] {
        let text = filter.trimmingCharacters(in: .whitespaces)
        return (accounts ?? []).filter { text.isEmpty || $0.name.localizedStandardContains(text) }
    }

    var body: some View {
        List {
            if let error { Text(error).foregroundStyle(Color.rojo) }
            if accounts == nil, error == nil { ProgressView().frame(maxWidth: .infinity) }
            ForEach(shown) { account in
                Button { start(account.id) } label: {
                    HStack(spacing: 14) {
                        Avatar(name: account.name, url: account.avatarUrl)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(account.name).fontWeight(.semibold)
                            if let description = account.description { Text(description).font(.footnote).foregroundStyle(Color.gris).lineLimit(2) }
                        }
                        Spacer()
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .disabled(busy)
                .listRowBackground(Color.clear)
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .background(Color.fondo)
        .searchable(text: $filter, placement: .navigationBarDrawer(displayMode: .always), prompt: L("search_accounts"))
        .navigationTitle(L("directory_title"))
        .brandBar()
        .task {
            do { accounts = try await api.directory() } catch { if !isCancellation(error) { self.error = errorText(error) } }
        }
    }

    private func start(_ id: String) {
        busy = true
        Task {
            do { onOpen(try await api.startConversation(accountId: id).id) } catch { self.error = errorText(error) }
            busy = false
        }
    }
}

/**
 * A member of a team writes to a customer by phone or email (`POST /messages` with `customer`), which finds or
 * creates the conversation, as the web's "Nueva conversación".
 */
struct NewConversationView: View {
    let accounts: [MyAccount]
    let onOpen: (String) -> Void
    @State private var accountId: String
    @State private var type = "phone"
    @State private var value = ""
    @State private var name = ""
    @State private var text = ""
    @State private var busy = false
    @State private var error: String?
    /** Kept while what is written stays the same, so sending again after a lost answer doesn't write twice. */
    @State private var clientId = UUID().uuidString.lowercased()

    init(accounts: [MyAccount], preselected: String?, onOpen: @escaping (String) -> Void) {
        self.accounts = accounts
        self.onOpen = onOpen
        _accountId = State(initialValue: accounts.first { $0.id == preselected }?.id ?? accounts.first?.id ?? "")
    }

    private func clean(_ text: String) -> String { text.trimmingCharacters(in: .whitespacesAndNewlines) }

    var body: some View {
        Form {
            if accounts.count > 1 {
                Picker(L("from_account"), selection: $accountId) { ForEach(accounts) { Text($0.name).tag($0.id) } }
            }
            Section {
                Picker("", selection: $type) {
                    Text(L("phone")).tag("phone")
                    Text(L("email")).tag("email")
                }
                .pickerStyle(.segmented)
                TextField(L(type), text: $value, prompt: type == "phone" ? Text(verbatim: "+57 300 123 4567") : nil)
                    .keyboardType(type == "phone" ? .phonePad : .emailAddress)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
                TextField(L("customer_name_optional"), text: $name)
            }
            Section { TextField(L("message"), text: $text, axis: .vertical).lineLimit(3...8) }
            if let error { Text(error).foregroundStyle(Color.rojo) }
            Button(L("send")) { send() }.buttonStyle(PrimaryButton()).listRowBackground(Color.clear).listRowInsets(EdgeInsets())
                .disabled(busy || accountId.isEmpty || clean(value).isEmpty || clean(text).isEmpty)
        }
        .navigationTitle(L("new_conversation"))
        .brandBar()
        .onChange(of: [accountId, type, value, text]) { clientId = UUID().uuidString.lowercased() }
    }

    private func send() {
        busy = true
        error = nil
        Task {
            do {
                let message = try await AppModel.shared.api.send(SendMessageRequest(
                    accountId: accountId,
                    customer: CustomerRef(type: type, value: clean(value), name: clean(name).isEmpty ? nil : clean(name)),
                    text: clean(text),
                    clientId: clientId
                ))
                onOpen(message.conversationId)
            } catch { self.error = errorText(error) }
            busy = false
        }
    }
}
