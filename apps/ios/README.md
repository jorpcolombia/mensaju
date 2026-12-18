# iOS (Swift)

> **Status (December 2026): frozen, not maintained.** This skeleton was written before most of the API existed and no
> longer matches it, so don't use it as a reference for the API or copy from it. When the iOS app starts, start from
> the Android app (`apps/android`, and its `CLAUDE.md` rules), which follows the current API. Known gaps:
>
> - Sends carry no `clientId`, so a retry duplicates.
> - `AttachmentType` has no `document`, and its strict enums fail the whole decode on any new value the server adds.
> - It uses `ably-cocoa`, which the account's per-user (MAU) Ably pricing refuses; the apps need Ably's `pubsub` device build.
> - No `User-Agent` with the build version (needed for `ANDROID_MIN_VERSION_CODE`-style retirement), no Turnstile, no
>   message requests, blocking, stickers, voice notes, polls…
> - Google/Apple/Facebook customer sign-in relied on `POST /auth/oauth/:provider/callback`, which the API no longer
>   offers: customers sign in through Clerk or a phone code, as on the web and Android.

Architectural skeleton — native Swift, no React Native. This package lays out the structure; wiring it into a buildable
Xcode project (APNs entitlements, target settings, Sign in with Apple
capability) happens when this milestone starts in earnest.

## Structure

- `Sources/Messages/Networking/APIClient.swift` — thin HTTP client for
  `services/api`, mirrors `packages/shared-types`' API contract.
- `Sources/Messages/Auth/` — customer auth (phone OTP / WhatsApp OTP /
  Google / Apple / Facebook) and staff auth (Clerk session, via Clerk's iOS SDK, not shown here;
  customers exchange it for a Mensaju JWT with `POST /auth/clerk`).
- `Sources/Messages/Realtime/AblyService.swift` — wraps `ably-cocoa`,
  authenticates via `POST /ably/token` (never holds an Ably API key
  client-side).
- `Sources/Messages/Conversations/` — conversation list + thread SwiftUI
  views, backed by `AblyService` for live updates and `APIClient` for
  history/send.
- `Sources/Messages/Attachments/S3UploadService.swift` — presigned-URL
  upload flow (`POST /attachments/presign` → direct `PUT` to S3).
- `Sources/Messages/Push/` — APNs registration + handling, tied to
  backend-triggered notifications on new messages.

## Not yet wired

- Xcode project file / target configuration
- Push notification entitlements
- Sign in with Apple / Google Sign-In SDK integration (stubs only)
