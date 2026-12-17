# apps/web

The Next.js app, served by the monolith in `services/api` and calling its API same-origin at `/api`. The repo-wide commands, git workflow and new-feature checklist are in the root [CLAUDE.md](../../CLAUDE.md); auth, permissions and what each API route does are in [services/api/CLAUDE.md](../../services/api/CLAUDE.md). Paths below are relative to `apps/web` unless they say otherwise.

## Pages and where they live

- Staff console (`/conversations`) and the organization/account panel (`/panel`). One door for everyone at `/login` (`components/CustomerLogin.tsx`: a phone code → backend-issued JWT in localStorage, or Clerk with Google/email; the old `/c` addresses redirect in `next.config.mjs`). The admin panel is under `/admin`, reached from the same bar and account menu by platform admins (`MeResponse.isAdmin`).
- Design tokens and all styles live in `app/globals.css`. API error codes are turned into user-facing text in `lib/errors.ts` (a new code from the API needs its text there), and dates/permission/role labels in `lib/labels.ts`. To choose among many options use `components/SearchSelect.tsx`. Flags: `components/Flag.tsx`; Windows has no flag emojis, so `public/fonts/banderas.woff2` (Twemoji) draws them.
- `/conversations` is the one inbox of everyone, with the open thread beside the list in the route layout: someone who entered with their phone alone gets `CustomerInbox` (their threads and the directory of verified accounts), a signed-in user `StaffInbox`; both open their customer threads at `/conversations/received/:id` through `ReceivedContext` (`components/ReceivedInbox.tsx`). For a signed-in user, beside the conversations of their accounts it shows, with all accounts or their personal one chosen in the menu, those where they are the customer (`lib/ownCustomer.ts` exchanges their Clerk session with `POST /auth/clerk`, which also ties to them what was written to their verified phone or email; rows merged by `combineInboxes`), and the directory below them, opened with `components/CustomerThread.tsx`. Without a phone verified it points them to `/conversations/phone` to confirm one, beside the list.
- The signed-in user's organizations and accounts come from `useMe()` (`lib/me.ts`, shared; call `reload()` after changing one), and the account menu (`AccountSwitcher`) stores the chosen organization/account in `lib/scope.ts`, which filters the staff inbox.
- Organization and account settings are one route per section inside a layout with a left menu (`components/settings/*`).
- The API documentation (`components/ApiDocs.tsx`) is public at `/docs`, linked from the site footer, and also a section of each organization's settings (`/panel/organizations/:id/api`, admins only), written by hand: update it whenever a route usable with an API token changes. The MCP guide is `components/settings/McpGuide.tsx`.
- Every account has a public link, `/m/<linkName or id>` (`app/m/[name]`, and `app/m/[name]/[channel]` for a verified organization's `<organization>/<channel>`; both render `components/AccountLinkPage.tsx`, which redirects an old name to the current one); build it with `accountLinkPath`. Message requests and blocked accounts show in a Solicitudes tab in both inboxes (`InboxTabs`, `RequestBanner`). Broadcast lists are at `/conversations/broadcasts`; a customer's own data at `/account`.

## Languages

- Routes are in English: every folder under `app` and every path or `#anchor` in a link (`/pricing`, `/login`, `/conversations/received/:id`), whatever language the page is shown in; only what people read is translated. When one is renamed, add the old address to `redirects()` in `next.config.mjs`: links, notifications already sent and installed apps keep using it.
- The web is written in Spanish: wrap every visible text in `t("…")` (`useT()` in client components, `await getT()` in server ones) and add its translation to `lib/texts/en.ts` and `pt.ts`; TypeScript fails while one is missing. Values go in `{0}`, `{1}`…, and elements (links, bold) through `t.rich`. Give constants that hold a text the type `Text` and translate them where they are shown. Dates and numbers use `t.locale`. Never build a sentence by joining pieces.
- The language is in the `lang` cookie, which the API reads too; without it, the browser's. Signed-in staff don't choose it on each page: `useAccountLanguage` shows the app in the language of the organization or account in use, set in their settings. `LanguageMenu` stays only on public pages, the customer's own account page (`/account`), the admin panel and for users without accounts. Whoever opens an account's link without having chosen gets its language.
- Message previews arrive in Spanish (`messagePreview`) and are translated when shown (`translatePreview`).

## Messaging in the browser

- Sending goes through `lib/outbox.ts`: the message shows at once, one per conversation goes out at a time, and a failed one waits for a retry. Every send carries a `clientId`, unique per sender, so a retry returns the stored message instead of a copy.
- `lib/messageList.ts` merges pages, responses and realtime events; never replace the list.
- Inbox events carry what a row shows (`ConversationChangedEvent`): `lib/conversationList.ts` updates that row and never reloads the list per message. The shared inbox behavior is `lib/inboxEvents.ts`.
- `POST /conversations/:id/read` is only called while the tab is visible. Inboxes report `POST /conversations/delivered` for unread threads each time they load (`lib/delivered.ts`).
- `lib/upload.ts` shrinks photos before sending, which also drops their location data. File limits and accepted document types come from `packages/shared-types/src/limits.ts`, shared with the API.
- `AttachmentView` renews a download link that is missing or expired.
- Ably: the browser loads the v3 device build from Ably's CDN and only subscribes; it asks `POST /ably/token` for one open conversation (`conversationId`) or for notifications only (`null`). "En línea" is Ably presence on the open conversation.
- Web Push uses the service worker in `public/sw.js`.
