# apps/android

The native Android app (Kotlin, Jetpack Compose), for customers and for team members. It talks to the same REST API as the web (`services/api`, see [services/api/CLAUDE.md](../../services/api/CLAUDE.md)), so read that one before changing what the app sends. The repo-wide rules (commits on `develop`, FUNCIONALIDADES.md, the new-feature checklist) are in the root [CLAUDE.md](../../CLAUDE.md).

## Build and run

Gradle 9.9 (wrapper included), AGP 9.5 (with built-in Kotlin: there is no `kotlin-android` plugin), Kotlin 2.5, JDK 17, compileSdk 37.1 (Coil needs it), minSdk 26. Versions live in `gradle/libs.versions.toml`.

On this Windows machine the SDK is in `C:\Android\sdk` (`local.properties`, not committed) and the JDK in `C:\Program Files\Microsoft\jdk-17.0.20.8-hotspot`. The user's folder has a space in its name, and Gradle's daemon can't open its local socket through the short `TEMP` path (`Unable to establish loopback connection`), so every Gradle run sets these first, in PowerShell:

```powershell
$env:TEMP="C:\Android\tmp"; $env:TMP="C:\Android\tmp"; $env:JAVA_HOME="C:\Program Files\Microsoft\jdk-17.0.20.8-hotspot"
```

```powershell
.\gradlew.bat assembleDebug     # app/build/outputs/apk/debug/app-debug.apk
.\gradlew.bat installDebug      # onto the running emulator or a phone with USB debugging
.\gradlew.bat assembleRelease   # app/build/outputs/apk/release/app-release.apk
.\gradlew.bat bundleRelease     # app/build/outputs/bundle/release/app-release.aab, what Google Play takes
```

```powershell
.\gradlew.bat testDebugUnitTest # JUnit tests in app/src/test (no device needed)
.\gradlew.bat lintDebug         # Android lint; passes with no errors (warnings left: newer versions, Spanish words it takes for typos)
```

Unit tests (`app/src/test`) cover the pure Kotlin that mirrors the server: `PreviewTest` runs `Preview.kt` against `packages/shared-types/fixtures/preview.json`, the same cases the API's `messagePreview.test.ts` reads; `KlipyTest` reads KLIPY's answers as `lib/klipy.ts` does; `OutboxTest` (order, a retry keeps its `clientId` and uploads, failures) and `MessageListTest` (`mergeMessages`) cover the conversation's logic; `InboxRowsTest`, `CollectSettledTest`, `AppVersionTest` and `QrSecretTest` the inbox merge, its single reload when several channels attach, `/app-config` and the QR sign-in; `ModelsTest` that the DTOs read answers with and without their optional fields. Screens are checked by building and trying them on the emulator (below). CI (`.github/workflows/android.yml`, on Linux) runs `testDebugUnitTest assembleDebug` when started by hand (`gh workflow run android.yml --ref <branch>`); the API's `pnpm test` also checks `DocumentTypes.kt`, that every string exists in the three languages, that `errorText` maps the error codes the app can get (`APP_ERROR_CODES`: add a code there when the app starts calling a route that returns it) and that the size limits (`MediaUploader`) and the edit and delete windows (`ThreadScreen`) match `limits.ts` (`services/api/src/androidParity.test.ts`).

### Releasing a new version

Every build that reaches a phone needs a higher `versionCode` (Android refuses to install over a higher one, and the Play Store rejects a repeated one) and a `versionName` people read; both are in `app/build.gradle.kts`. The app sends them in its `User-Agent` (`Mensaju-Android/<versionName> (<versionCode>)`), so the server can tell old builds apart. Phones update late: the API must keep answering the shape older builds expect (root CLAUDE.md, "Installed apps lag behind the server").

When a build can no longer be served (an API change it can't survive, a security fix), retire it from the server instead of breaking it:

1. Publish the new build and wait until it is in the store (`ANDROID_UPDATE_URL`, the Play Store page unless set, is where the app sends people).
2. Set `ANDROID_LATEST_VERSION_CODE` to its `versionCode` (Doppler `prd`, synced to Railway): older builds show a banner on the inbox asking to update, and keep working.
3. When the old builds must stop, set `ANDROID_MIN_VERSION_CODE`: every API call from a build below it answers `426 app_outdated` and the app shows a screen that only lets the user update (`ui/Update.kt`). Only `GET /app-config` and `/health` still answer them.

The app reads `GET /app-config` at start and each time it comes back to the front (`AppContainer.checkVersion`), and reacts to `426 app_outdated` from any call (`Api.onOutdated`). Builds older than this mechanism are `versionCode` 1 (`0.1.0`); the first one with it is 2 (`0.2.0`). Setting `ANDROID_MIN_VERSION_CODE` to 2 retires the old ones, which only show "Algo salió mal (app_outdated)": they can't learn the screen after the fact. Never publish a build with `versionCode` 1 again.

### Build types

| | applicationId | Server | Clerk |
|---|---|---|---|
| debug | `com.mensaju.app.dev` ("Mensaju Dev") | `http://10.0.2.2:3000` (the PC's localhost, seen from the emulator) | development instance (`pk_test_…`) |
| release | `com.mensaju.app` ("Mensaju") | `https://mensaju.com` | production instance (`pk_live_…`) |

Both live in `gradle.properties` (`mensaju.debug.*`, `mensaju.release.*`) and reach the code as `BuildConfig.BASE_URL` and `BuildConfig.CLERK_PUBLISHABLE_KEY`. Publishable keys are public; never put a secret there. To use the debug build on a real phone against the PC, change `mensaju.debug.baseUrl` to the PC's LAN address and add it to `src/debug/res/xml/network_security_config.xml` (only those hosts may use plain `http`, and only in debug builds: release's, in `src/main`, allows no cleartext at all).

The two builds install side by side. Release is signed with the debug key unless `mensaju.signing.storeFile`, `storePassword`, `keyAlias` and `keyPassword` are set in `~/.gradle/gradle.properties`: before publishing to Play Store make a real key and keep it out of the repo (`*.jks` is ignored). A copy of the last release APK can be left in `dist/` (ignored) for the user to install.

Release builds go through R8 (`isMinifyEnabled`, `isShrinkResources`): `app/proguard-rules.pro` keeps what reflection needs (kotlinx.serialization's serializers, Ably, Clerk, `@JavascriptInterface`; OkHttp, Media3 and Firebase bring their own rules) and removes `Log.d`/`Log.i`/`Log.v` calls. A new library that reads its classes by reflection needs its rules there, and a release build tried on a phone: a missing rule only fails at run time. Crashes from Play come obfuscated; `build/outputs/mapping/release/mapping.txt` of that build reads them.

### Play Store listing

`play-store/listing/<language>/` holds the texts of the store page (title, short description of at most 80 characters, full description of at most 4000) and `play-store/graphics/` its pictures. They are copied into Play Console by hand: change them here first. `python apps/android/scripts/store-graphics.py <folder>` makes the pictures again from captures of a debug build against a made-up API (see the script); never use captures with real conversations. The texts follow `apps/ios/app-store/metadata/`: a change to one usually goes to the other.

## Try it on the emulator

The AVD is `mensaju` (Pixel 7, Android 15, Google APIs). Start it with `C:\Android\sdk\emulator\emulator.exe -avd mensaju -no-snapshot-save` (in the background) and run the local server (`pnpm dev:doppler` at the repo root).

Signing in without codes: debug builds accept a session in the launch intent (`MainActivity.handle`, `devCustomerToken` / `devClerkTicket`; release builds ignore them). `services/api/scripts/android-dev-session.mjs` makes one and launches the app with it:

```powershell
$env:ADB="C:\Android\sdk\platform-tools\adb.exe"; doppler run -- node services/api/scripts/android-dev-session.mjs customer
```

```powershell
$env:ADB="C:\Android\sdk\platform-tools\adb.exe"; doppler run -- node services/api/scripts/android-dev-session.mjs staff
```

`customer` signs in as a test customer; `staff` as the Clerk development user `E2E_CLERK_USER_EMAIL` (by sign-in ticket). Both sides share an approved organization and account "E2E-Android" with a conversation between them, so one side can be the app and the other a script or the web. The script refuses anything but `mensaju_dev` and Clerk test keys, and names everything `E2E-…` so the e2e cleanup deletes it.

Driving the emulator from the Bash tool: set `MSYS_NO_PATHCONV=1` (Git Bash rewrites `/sdcard/…`), find coordinates with `adb shell uiautomator dump /sdcard/ui.xml` + `adb shell cat /sdcard/ui.xml`, type with `adb shell input text "Hola%smundo"` (`%s` is a space), and screenshot with `adb exec-out screencap -p > file.png`. Gboard's stylus tutorial steals the first tap on a text field: `adb shell settings put secure stylus_handwriting_enabled 0`. For location, `adb emu geo fix <lon> <lat>`; a contact for the picker can be added with `adb shell content insert --uri content://com.android.contacts/raw_contacts …` then its `data` rows; the emulator's microphone records silence, so voice notes have a flat waveform. Photos and videos for the picker: `adb push` them to `/sdcard/Pictures` or `/sdcard/Movies` and broadcast `android.intent.action.MEDIA_SCANNER_SCAN_FILE`. The app's own logs: `adb logcat --pid=$(adb shell pidof com.mensaju.app.dev)`; Ably's state is logged under the `Realtime` tag.

Messages are sent with `POST /messages` (`conversationId`, `text`, `clientId`); there is no `POST /conversations/:id/messages`, and an unknown `/api/…` POST falls through to Next.js and never answers.

## Map of the code (`app/src/main/java/com/mensaju/app`)

- `MensajuApp` / `AppContainer`: the one place that builds the shared objects (session, API, realtime, notifications, push) and reacts to sign-in/out. No dependency-injection framework.
- `MainActivity`: intents in (a notification's `conversationId`, photos and videos shared from other apps, the Clerk OAuth redirect, the debug session extras), asks for the notification permission, hosts `ui/Root.kt` (navigation).
- `data/`: `AppVersion.kt` (whether this build must or should update, from `/app-config`), `Api.kt` (OkHttp + kotlinx.serialization, errors as `ApiException(status, code)`, the `lang` cookie the server reads), `Endpoints.kt` (one function per route), `Models.kt` (the DTOs), `Preview.kt` (one-line summaries for notifications and the inbox), `Session.kt` (who is signed in, kept in SharedPreferences; the customer's token encrypted with an Android Keystore AES-GCM key, `TokenCipher.kt`, and a plain one from older builds encrypted on first read; `session.xml` is left out of backups and device transfers by `res/xml/backup_rules.xml` and `data_extraction_rules.xml`).
- `auth/`: `LoginScreen` + `LoginViewModel`, one screen for everyone: WhatsApp sign-in or a code by WhatsApp/SMS (with Cloudflare Turnstile in `Turnstile.kt` when the server asks for it; the server's `signInTicket` signs them in to Clerk too), the QR the web shows in `/account` (scanned with Google Play services' code scanner, no camera permission), an email code or Google through Clerk. After a Clerk sign-in, `AppContainer.enterWithClerk` always picks the team side, which also shows their own messages (below). `StaffAuth.kt` is the only file that touches Clerk's SDK.
- `inbox/`: the conversation list (tabs Chats / Requests / Archived, account filter and search for the team, pin, mute, archive, mark unread, accept or block requests). On the team side it merges, like the web's `combineInboxes` (`InboxRows.kt`), the accounts' conversations with those where the person is the customer: `AppContainer.loadOwnCustomer` exchanges the Clerk session for their customer token (`POST /auth/clerk`; `409 phone_required` until they confirm a phone, which `settings/ChangePhoneDialog` does with the code), and `ownApi` / `ownRealtime` use it. Those rows (`InboxRow.own`) open with `thread/<id>?own=true`; a notification about one carries `own` (ours) or a `/received/` url (push), and `ownConversationIds` remembers them.
- `thread/`: the conversation (`ThreadViewModel` keeps messages, merged by `MessageList.kt`'s `mergeMessages`, and the composer; `Outbox.kt` the pending sends of every conversation, owned by `AppContainer.outbox` so leaving the screen doesn't stop them (`ApiOutboxSender` uploads and posts), which the screen only observes; `MessageBubble` draws every kind of message; `ThreadScreen` the screen, the composer and the message menu; `ComposerExtras` the sticker sheet, the voice-note bar and the location and contact dialogs; `Klipy` the sheet's GIFs tab, which searches KLIPY straight from the phone with the key from `GET /stickers/klipy`, as KLIPY's terms ask, and sends `klipy` in `POST /messages`).
- `media/`: `MediaUploader` (resize photos to 2048 px JPEG like the web, check sizes, presign + PUT with progress; documents by `documentMimeType` in `DocumentTypes.kt`, a copy of `limits.ts`), `VoiceRecorder` (AAC `audio/mp4` with the web's 64-step waveform), `MediaViewerScreen` (zoomable photo, video/audio with Media3).
- `realtime/Realtime.kt`: Ably. `push/`: local notifications (`Notifier`), FCM (`PushService`, `PushRegistrar`). `start/`: write to an account (customers) and new conversation (team). `settings/`: who is signed in, their phone, notifications, the data policy (`/privacy` in the browser), and for customers deleting their data inside the app (`DELETE /customers/me` after a confirmation like `/account`'s, then sign-out: Play requires it), besides `/account` in the browser for downloading it.
- `res/values*/strings.xml`: Spanish (default), English and Portuguese.

## Rules

- **The API is the contract.** `Models.kt` mirrors `packages/shared-types/src/api.ts` and `models.ts`; unknown fields are ignored, so the server can add fields freely, but when a field changes meaning or a route changes, change the app in the same commit. The copies with a check: `DocumentTypes.kt` and the strings of the three languages (`androidParity.test.ts`), `Preview.kt` (the shared fixture). `Preview.kt` mirrors `messagePreview`/`translatePreview` of shared-types; `errorText` in `ui/Common.kt` maps the same error codes as `apps/web/lib/errors.ts` (a new code needs a string in the three languages, or it shows "Algo salió mal (code)").
- **Permissions are the server's.** The app hides what the requester can't do (`MyAccount.canRead` / `canSend`) but never decides access; a 403 is shown, not prevented.
- **Every send carries a `clientId`** (UUID) and keeps it across retries, so a retry never duplicates (`Pending` in `thread/Outbox.kt`). Files are uploaded before the send and kept uploaded for its retries.
- **Texts:** every string in `values/strings.xml` (Spanish), `values-en` and `values-pt`, never hard-coded. The API gets the phone's language in the `lang` cookie (`appLanguage()`), so notifications and errors come back in it.
- **Ably:** only `io.ably.pubsub:device-android` works: the account's MAU pricing refuses `ably-android`/`ably-java`. The client only subscribes; everything is published by the API. Tokens come from `POST /ably/token` (`null` for the notification channels only, or one `conversationId`), and the app listens to every `…:notifications` channel the token's capability names. When one attaches without `resumed` (the first time, or after a long disconnection) events may have been missed, so the inbox reloads its list, once for all of them (`Realtime.inboxReattached`).
- **Team-only data stays off customer screens**: `customerName` and the customer's identity are only shown to the team (`conversationTitle`), as on the web.
- **No secrets in the app**, no tokens in logs (release builds strip `Log.d/i/v`).

## Notifications

- With the app open or in the background, the notifications channel of Ably shows a local notification for each message from the other side (not for muted or archived conversations, nor for the conversation on screen). Tapping it opens the conversation.
- With the app closed, only push (FCM) can wake it. The server already sends it (`lib/push.ts`, FCM HTTP v1) to the tokens registered with `POST /devices/register`, but needs Firebase:
  1. Create a Firebase project, add Android apps `com.mensaju.app` and `com.mensaju.app.dev`, download `google-services.json` into `apps/android/app/` (ignored by git; the build applies the Google services plugin only when the file is there and sets `BuildConfig.HAS_FIREBASE`).
  2. In Firebase, *Project settings → Service accounts*, generate a private key and put its JSON in `FCM_SERVICE_ACCOUNT_JSON` (Doppler `dev` and `prd`; production syncs to Railway).
  With Firebase in place the app stops showing its own notifications for what push already shows (`AppContainer.onInboxEvent`).

## Clerk (team sign-in)

The app uses `com.clerk:clerk-android-api` with the same Clerk application as the web. Each instance (development and production) needs **Native API** enabled in the Clerk dashboard, and for Google the app's redirect allowed (Clerk's Android docs, "allowlist your redirect URL"). On the development instance the session and its tokens work (tried with a sign-in ticket); the email code and Google haven't been tried on a device yet.

## What the web has that the app doesn't yet

Creating polls; forwarding; the text of a voice note (`transcript` in its attachment, which arrives with a `message.updated`); marking a conversation unread from one message on (`unreadFromMessageId` in `PUT /conversations/:id/preferences`; the inbox already shows its count, and `Conversation.unreadFromMessageId` is read but the thread draws no divider yet); starred messages and the conversation's media gallery; broadcast lists, labels (`Conversation.labelIds` is read, not shown), quick replies, the contact's identifier of the account's own (`externalId`: read into `Conversation`, not shown yet; shown on the web, set in `PATCH /conversations/:id` or `customer.externalId`, and sending to several people from an Excel or CSV), internal notes, scheduled messages; turning disappearing messages on or off (either side); opening an account's `/m/…` link in the app, with its `?text=` and UTMs (`visit` in `POST /conversations`); the organization panel and the admin panel (the app opens `/panel` and `/account` in the browser). Receiving all of them works: every message kind is drawn. Add them following the web (`apps/web`) and the same routes.
