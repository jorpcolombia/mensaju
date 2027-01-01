import AVFoundation
import SwiftUI
import VisionKit

/** The secret in a QR of ours: what follows `#` in `<site>/qr#<secret>`. */
func qrSecret(_ raw: String) -> String? {
    guard let match = raw.trimmingCharacters(in: .whitespacesAndNewlines).wholeMatch(of: #/https?://[^/#?]+/qr#([A-Za-z0-9_-]{43})/#) else { return nil }
    return String(match.1)
}

/** The camera, until it reads a QR. */
struct QrScannerSheet: View {
    let onRead: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var ready: Bool?

    var body: some View {
        NavigationStack {
            Group {
                switch ready {
                case true?: Scanner(onRead: onRead).ignoresSafeArea()
                case false?: Text(L("qr_scanner_unavailable")).multilineTextAlignment(.center).padding(32)
                case nil: ProgressView()
                }
            }
            .navigationTitle(L("login_with_qr"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(L("cancel")) { dismiss() } } }
        }
        .task {
            let allowed = await AVCaptureDevice.requestAccess(for: .video)
            ready = allowed && DataScannerViewController.isSupported && DataScannerViewController.isAvailable
        }
    }
}

private struct Scanner: UIViewControllerRepresentable {
    let onRead: (String) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(onRead) }

    func makeUIViewController(context: Context) -> DataScannerViewController {
        let scanner = DataScannerViewController(recognizedDataTypes: [.barcode(symbologies: [.qr])], isHighlightingEnabled: true)
        scanner.delegate = context.coordinator
        try? scanner.startScanning()
        return scanner
    }

    func updateUIViewController(_ scanner: DataScannerViewController, context: Context) {}

    static func dismantleUIViewController(_ scanner: DataScannerViewController, coordinator: Coordinator) { scanner.stopScanning() }

    @MainActor final class Coordinator: NSObject, DataScannerViewControllerDelegate {
        private let onRead: (String) -> Void
        private var done = false

        init(_ onRead: @escaping (String) -> Void) { self.onRead = onRead }

        func dataScanner(_ scanner: DataScannerViewController, didAdd items: [RecognizedItem], allItems: [RecognizedItem]) {
            for case let .barcode(code) in items {
                guard !done, let text = code.payloadStringValue else { continue }
                done = true
                onRead(text)
            }
        }
    }
}
