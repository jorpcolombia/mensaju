import SwiftUI

/** This build is below the server's minimum (`426 app_outdated`): nothing else works until it is updated. */
struct UpdateRequiredView: View {
    let url: URL
    @Environment(\.openURL) private var openURL

    var body: some View {
        VStack(spacing: 16) {
            Image(systemName: "arrow.down.app").font(.system(size: 48)).foregroundStyle(Color.acento)
            Text(L("update_required_title")).font(.title2.bold())
            Text(L("update_required_text")).foregroundStyle(Color.gris)
            Button(L("update_app")) { openURL(url) }.buttonStyle(PrimaryButton()).padding(.top, 8)
        }
        .multilineTextAlignment(.center)
        .padding(32)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

/** A newer build is out (below the server's `latestBuild`): this one still works. */
struct UpdateBanner: View {
    private let app = AppModel.shared
    @Environment(\.openURL) private var openURL

    var body: some View {
        if case let .recommended(url) = app.update, !app.updateBannerDismissed {
            HStack {
                Text(L("update_available")).font(.subheadline)
                Spacer()
                Button(L("update_app")) { openURL(url) }.fontWeight(.bold)
                Button { app.updateBannerDismissed = true } label: { Image(systemName: "xmark").frame(width: 32, height: 32) }
                    .accessibilityLabel(L("close"))
            }
            .foregroundStyle(Color.tintaFija)
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            .background(Color.mangoSuave)
        }
    }
}
