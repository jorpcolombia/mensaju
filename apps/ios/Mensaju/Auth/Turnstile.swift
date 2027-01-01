import SwiftUI
import WebKit

/**
 * Cloudflare Turnstile, which `POST /auth/otp/request` asks for before a code goes out (each one costs a message).
 * The widget only works on the site's own address, so the page is loaded as if it were the site's: its key lists
 * that host.
 */
struct TurnstileSheet: View {
    let siteKey: String
    let onResult: (String?) -> Void

    var body: some View {
        VStack(spacing: 20) {
            Text(L("captcha_title")).font(.headline)
            TurnstileView(siteKey: siteKey, onResult: onResult).frame(height: 80)
            Button(L("cancel")) { onResult(nil) }
        }
        .padding(24)
        .presentationDetents([.height(240)])
        .interactiveDismissDisabled()
    }
}

private struct TurnstileView: UIViewRepresentable {
    let siteKey: String
    let onResult: (String?) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(onResult) }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        configuration.userContentController.add(context.coordinator, name: "mensaju")
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.navigationDelegate = context.coordinator
        view.isOpaque = false
        view.backgroundColor = .clear
        view.scrollView.isScrollEnabled = false
        view.loadHTMLString(page, baseURL: URL(string: AppInfo.baseURL))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    static func dismantleUIView(_ view: WKWebView, coordinator: Coordinator) {
        view.configuration.userContentController.removeAllScriptMessageHandlers()
    }

    private var page: String {
        """
        <!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
        <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
        <style>body{margin:0;display:flex;justify-content:center}</style></head>
        <body><div class="cf-turnstile" data-sitekey="\(siteKey)" data-callback="ok" data-error-callback="bad"></div>
        <script>function ok(t){webkit.messageHandlers.mensaju.postMessage(t)} function bad(){webkit.messageHandlers.mensaju.postMessage(null)}</script></body></html>
        """
    }

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        private let onResult: (String?) -> Void
        private var loaded = false

        init(_ onResult: @escaping (String?) -> Void) { self.onResult = onResult }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame else { return }
            onResult(message.body as? String)
        }

        /** The page only loads Cloudflare's widget: no link in it may take the window elsewhere. */
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
            let first = action.targetFrame?.isMainFrame == true && !loaded
            if first { loaded = true }
            decisionHandler(first || action.targetFrame?.isMainFrame == false ? .allow : .cancel)
        }
    }
}
