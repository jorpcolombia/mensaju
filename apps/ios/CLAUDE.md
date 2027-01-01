# apps/ios

The native iPhone app (Swift, SwiftUI, iOS 17+), for customers and for team members. It follows the Android app screen by screen (`apps/android`), on the same REST API (`services/api`, see [services/api/CLAUDE.md](../../services/api/CLAUDE.md)). The repo-wide rules are in the root [CLAUDE.md](../../CLAUDE.md).

## Build and test

There is no Mac here: **GitHub Actions builds it** (`.github/workflows/ios.yml`, macOS 26 with Xcode 26; free while the repository is public) on pushes to `main`, `develop` and `ios-app` and on pull requests that touch `apps/ios` or `packages/shared-types`. It runs the unit tests and the UI tests on a simulator, and leaves pictures of the screens in the run's `ios-screenshots` artifact: look at them after changing a screen (`gh run download <run> -n ios-screenshots`; `manifest.json` names them, and `Dark/` has the ones in dark mode).

The Xcode project is not in git: `project.yml` describes it and `xcodegen generate` makes `Mensaju.xcodeproj` and `Mensaju/Info.plist`. Versions of the two packages (Ably, Clerk), the addresses and keys of each build, and the permission texts are all there. On a Mac: `xcodegen generate`, open the project, run the `Mensaju` scheme.

- `MensajuTests`: the logic without screens. The preview cases come from `packages/shared-types/fixtures/preview.json`, shared with the API and Android.
- `MensajuUITests`: walks the customer's screens against `scripts/mock-server.mjs`, a made-up API on :3000 (no secrets). A new screen or route there needs its answer in that file. Launch arguments of debug builds: `-devSignedOut` and `-devCustomerToken <token>` (signs in without codes).
- `services/api/src/androidParity.test.ts` ("ios app"), with the API's tests, checks this app's hand-made copies: document types, size limits, edit and delete windows, error codes in `errorText`, and that every string used exists in the three languages.

| | Bundle id | Server | Clerk |
|---|---|---|---|
| Debug | `com.mensaju.app.dev` ("Mensaju Dev") | `http://localhost:3000` (the simulator shares the Mac's) | development |
| Release | `com.mensaju.app` ("Mensaju") | `https://mensaju.com` | production |

## Code

- `App/AppModel.swift` is the container everything shares (Android's `AppContainer`): session, APIs, realtime, outbox, notifications. `App/MensajuApp.swift` has the navigation.
- `Data/`: `Models.swift` (the API's types, by hand), `Api.swift` (calls, `401` and `426`), `Endpoints.swift` (every route used, in one place), `Session.swift` (customer token in the Keychain).
- `Realtime/Realtime.swift` is the only file that imports Ably (`AblyPubSubDevice`, the device build: the account's per-user pricing refuses `ably-cocoa`), `Auth/StaffAuth.swift` the only one that imports Clerk (whose `Session` and `User` clash with ours).
- `Inbox/`, `Thread/`, `Media/`, `Start/`, `Settings/`: each screen with its model. `Thread/Outbox.swift` is the app's queue of sends.

## Rules

- **The server may add anything.** Decoding must survive unknown values and missing fields: types as `String`, never enums; optional or `@Defaulted` for whatever isn't always there.
- **Every text** goes through `L("key")` and in the three `Resources/<language>.lproj/Localizable.strings`, with the same key as Android's `strings.xml` when it has one. Permission texts are in `project.yml` and `InfoPlist.strings`.
- **Sends** go through the `Outbox` with a `clientId`, kept on a retry. Messages are merged by id (`mergeMessages`), never replaced.
- **A member of a team is also a customer**: rows and threads marked `own` are read and written with their customer token (`ownApi`, `ownRealtime`), as on Android.
- Files to send are copied to the app's own folder (`OwnFiles`) and only those are ever deleted. Photos and videos lose their location.
- Nothing secret in the app or the workflow (publishable keys are public), and no tokens in logs.
- **Liquid Glass is off** (`UIDesignRequiresCompatibility` in `project.yml`): iOS 26 looks like 17 and 18. Xcode 27 ignores it: before moving to it, look at the bars' buttons, and keep `plainEdges()` on the thread, whose list is drawn upside down and would be blurred whole.
- SwiftUI state lives in `@MainActor @Observable` classes. `ThreadModel.init` must have no side effects: SwiftUI may build it more than once; they start in `start()`.

## Versions

Raise `CURRENT_PROJECT_VERSION` (the build number) and `MARKETING_VERSION` in `project.yml` for every build that reaches a phone. The app says them in its `User-Agent` (`Mensaju-iOS/<version> (<build>)`). To retire old builds, as on Android: `IOS_LATEST_BUILD` shows a banner, `IOS_MIN_BUILD` blocks (`426 app_outdated`), and `IOS_UPDATE_URL` is where both send people (the App Store page, once there is one).

## Notifications

With the app open they are local ones made from Ably's events. Push needs an Apple Developer account; then: create the APNs key and set `APNS_*` in Doppler, set `MENSAJU_PUSH` to `YES` and uncomment `CODE_SIGN_ENTITLEMENTS` in `project.yml`. The app then registers its token (`platform: "ios"`) and leaves notifying to the server.

## Before the App Store

- Apple Developer account (US$99 a year), signing and TestFlight: nothing is signed for real phones yet.
- **Sign in with Apple**: Apple asks for it (or an equivalent) in apps that offer Google (guideline 4.8).
- **Deleting a team member's account inside the app** (guideline 5.1.1): customers can delete their data; team members can't yet.
- In Clerk's production instance: Native API on, and the app's redirect allowed for Google (`com.mensaju.app://callback`).
- Turnstile's key must list the site's host (it loads as if it were the site).
- Never tried yet, for lack of them: a real iPhone, camera, microphone, QR scanner, push, and real Ably and Clerk sessions.

## What Android has that this app doesn't yet

Sending stickers, GIFs (KLIPY), the location and contacts (it shows those it receives); receiving files shared from other apps. It also lacks what Android lacks (`apps/android/CLAUDE.md`, "What the web has that the app doesn't yet").
