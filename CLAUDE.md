# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A WhatsApp-style messaging platform: approved organizations send real-time messages to customers and receive replies in one shared conversation thread per customer, across Android, iOS, and Web. See [README.md](README.md) for the full functional spec (organizations, customers, conversations, approval/rate-limiting, admin panel).

## Commands

This is a pnpm/Turborepo monorepo (`pnpm@11.20.0`, Node `>=22`). Run commands from the repo root unless noted.

```bash
pnpm install

# Run a task across all workspaces (turbo)
pnpm build
pnpm dev
pnpm lint
pnpm typecheck
pnpm test

# Run a task for a single workspace
pnpm --filter @messages/api dev        # Monolith on :3000: Next.js (web+admin) + REST API under /api (tsx watch)
pnpm --filter @messages/api typecheck  # tsc --noEmit
pnpm --filter @messages/api build      # tsc -p tsconfig.json
```

Tests run with vitest in `services/api` (`pnpm --filter @messages/api test`). Most are unit tests with a mocked Redis; `src/routes/integration.test.ts` drives the real Express app with supertest against an in-memory MongoDB (`mongodb-memory-server`, which downloads a `mongod` binary on first run — if that is impossible the suite skips locally, and CI sets `REQUIRE_MONGO_TESTS=1` so it must run). Redis, Ably, S3 and Clerk are faked in that suite. ESLint is wired up via the root `eslint.config.mjs` and `pnpm lint`; CI (`.github/workflows/ci.yml`) runs lint, typecheck, build and test. On Windows, `pnpm build` of the Next.js apps needs `NEXT_DISABLE_STANDALONE=1` (standalone output needs symlink privileges); Docker/Railway builds keep standalone.

End-to-end tests live in `packages/e2e` (Playwright with the installed Chrome) and run with `pnpm test:e2e`, which takes its secrets from the Doppler `dev` config and reuses a server already running on :3000. They are not part of `pnpm test` or CI. The staff user is the Clerk development user in `E2E_CLERK_USER_EMAIL` (signed in by ticket, no password); the customer gets a locally signed JWT. The suite refuses to run unless the target is localhost, the Clerk keys are test keys and the database is `mensaju_dev`, and it only deletes data whose name starts with `E2E-`.

Local env setup (the API/server and the web app each need their own env file):

```bash
cp services/api/.env.example services/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Alternatively, secrets come from Doppler: `doppler.yaml` links the repo to project `mensaju` / config `dev` (one config for the whole monolith); run `pnpm dev:doppler`. Production syncs the `prd` config into Railway variables via Doppler's Railway integration (see README).

Requires local MongoDB and Redis (or hosted, via `MONGODB_URI`/`REDIS_URL`), plus one Clerk app, Ably, S3, and Onurix (SMS) and Atria (WhatsApp) credentials to exercise auth/messaging end-to-end.

## Architecture

### Workspaces

- `services/api` — the deployable **monolith**: one Node process (`src/server.ts`) that serves the Express REST API under `/api` (`src/app.ts` builds it; routes in this doc are relative to `/api`) and hands every other request to the Next.js app in `apps/web` (`next({ dir: apps/web })`). `/health` is at the root.
- `apps/web` — Next.js app: staff console (`/conversations`) and the organization/account panel (`/panel`), the customer web app under `/c` (phone OTP login → backend-issued JWT in localStorage, org directory, threads; shares `components/Thread.tsx`), and the admin panel under `/admin`. It calls the API same-origin at `/api`. The UI is in Spanish, English and Portuguese (see Languages below); design tokens and all styles live in `app/globals.css`, API error codes are turned into user-facing text in `lib/errors.ts`, and dates/permission/role labels in `lib/labels.ts`. Both messengers keep their inbox in the route layout (`StaffInbox`, `CustomerInbox`) with the open thread beside it. `/conversations` is the one inbox of a signed-in person: beside the conversations of their accounts it shows, with all accounts or their personal one chosen in the menu, those where they are the customer (`lib/ownCustomer.ts` exchanges their Clerk session with `POST /auth/clerk`, which also ties to them what was written to their verified phone or email; rows merged by `combineInboxes`), opened at `/conversations/recibidos/:id` with `components/CustomerThread.tsx`, shared with `/c`. Without a phone verified it points them to `/c` to confirm one. The signed-in user's organizations and accounts come from `useMe()` (`lib/me.ts`, shared; call `reload()` after changing one), and the account menu (`AccountSwitcher`) stores the chosen organization/account in `lib/scope.ts`, which filters the staff inbox. Organization and account settings are one route per section inside a layout with a left menu (`components/settings/*`). The API documentation is a section of each organization's settings (`/panel/organizations/:id/api`, admins only), written by hand: update it whenever a route usable with an API token changes.
- `apps/ios` / `apps/android` — native Swift/Kotlin app skeletons (no React Native).
- `packages/shared-types` — API contract + domain types shared by web/admin/api (`api.ts`, `app.ts`, `models.ts`).
- `packages/db` — Mongoose models and connection, shared by services/apps that talk to MongoDB directly (e.g. `services/api`).

Workspace packages (`@messages/*`) are built via `tsc` and consumed as `workspace:*` deps, so after editing `packages/db` or `packages/shared-types` you generally need to rebuild them (`pnpm --filter @messages/db build`) before a dependent app picks up the change, unless it's run through `dev`/turbo which handles `^build` dependencies.

### Auth model (the key thing to understand before touching API routes)

There is **one Clerk application**, API tokens, plus a customer identity of our own. Clerk only handles login; **Clerk Organizations are not used** — organizations, membership and account access are our own collections.

1. **Clerk (staff and admins)** — verified via `requireOrgSession()` in [services/api/src/middleware/auth.ts](services/api/src/middleware/auth.ts), which sets `req.clerkUserId`; `loadUser` ([middleware/userContext.ts](services/api/src/middleware/userContext.ts)) resolves it to the local `User` doc, creating it from Clerk on first sight (`ensureUser` in `lib/users.ts`) so a missing `user.created` webhook never locks anyone out. Clerk `user.created/updated/deleted` webhooks are applied by `lib/clerkEvents.ts`; deleting a user removes their memberships (promoting a successor admin if needed), grants and devices, and suspends their personal account.
2. **Admins are Clerk users listed in code** — `requireAdminSession()` verifies the same Clerk session and then requires `req.clerkUserId` to be in `ADMIN_CLERK_USER_IDS` in [services/api/src/config/admins.ts](services/api/src/config/admins.ts) (optionally extended by the `ADMIN_CLERK_USER_IDS` env var). Everyone else gets `403 not_admin`. The `Admin` doc is created lazily by `loadAdmin` purely as an audit-log reference.
3. **Customers hold a backend-signed JWT** (`lib/customerSession.ts`), verified via `requireCustomerSession()`, whichever way they signed in. With Clerk (`POST /auth/clerk`, `lib/customerClerk.ts`) the session is exchanged for that JWT; the first time it answers `409 phone_required` until the person has a phone verified in Clerk or sends one with a code of ours (`phone` + `code`), which `components/CustomerLogin.tsx` asks for. With a phone code alone (`/auth/otp/*`) only where a channel has credentials (`lib/otp/channels.ts`, `GET /auth/methods`). SMS go through Onurix (`lib/onurix.ts`), which makes and checks those codes itself and only answers to the server IPs registered in its portal. WhatsApp codes go out through Atria, which only delivers them (`lib/otp/whatsappProvider.ts`). The other way around, the person sends Mensaju's WhatsApp a code the page shows (`lib/whatsappLogin.ts`): Atria reports it to `POST /webhooks/atria`, and the page, which holds a secret id, gets in. A phone or email is tied to a customer only once verified; never add a route that links one without proof. The same Clerk user can be staff and customer.
4. **API tokens** — `snd_…` secrets bound to one account (SHA-256 hash stored, see `lib/apiTokens.ts`), with their own `scopes`. Only accepted on the shared routes via `resolveRequester()`.

### Organizations, accounts and permissions

- `Organization` (carries the approval status) → many `Account`s (creating an organization also creates a first one with its name; the sender identity customers talk to: name, description, `avatarKey`). An individual user instead owns one `Account` with `ownerType: "individual"` (unique per user) that no one else can reach.
- `OrganizationMember` links a `User` to an organization as `admin` (one or more) or `member`. The last admin can't be demoted/removed.
- `AccountAccess` grants a non-admin member `messages:read` / `messages:send` on one account. Org admins get every permission on every account of their org implicitly. All of this is computed in [lib/accessControl.ts](services/api/src/lib/accessControl.ts) (`getUserAccountAccess`, `listUserAccounts`) — don't re-derive permissions elsewhere.
- Management routes (`routes/organizations.ts`, `routes/accounts.ts`) use `loadUser` + `loadOrganization()` / `loadAccount({ manage })`; accounts a user can't reach answer 404, not 403.
- Every account has a public link, `/m/<linkName or id>` (`apps/web/app/m/[name]`, `GET /accounts/link/:name`), where a customer signs in and lands in the conversation; `?text=` leaves a message written, never sent. It also opens for unverified accounts, with a warning, but not for blocked ones. Build it with `accountLinkPath`. Accounts also have an optional `country` (ISO) and `timeZone` (IANA), validated against `COUNTRY_TIME_ZONES` in `packages/shared-types/src/countries.ts` (generated from CLDR). To choose among many options use `components/SearchSelect.tsx`.
- `ApiToken.scopes` use the same permission vocabulary as `AccountAccess`.
- Verification (`lib/verification.ts`): an organization admin / personal-account owner calls `POST /organizations/:id/verification` or `POST /accounts/:id/verification` (organization accounts are verified through their organization); platform admins decide through `/admin/organizations/*` and `/admin/accounts/*` (individual accounts only). Both use the same fields (`approvalStatus`, `verificationRequestedAt`, `decisionNote`) and the same `ApprovalAuditLog` (`organizationId` xor `accountId`; `request` entries have `requestedBy`, decisions have `adminId`). Requests email the platform admins (`ADMIN_NOTIFY_EMAILS` plus the Clerk email of each id in `config/admins.ts`); decisions email the organization's admins / the account owner. Emails are sent by the job queue.
- The public pricing page (`/precios`) offers the plans; its form posts to `POST /contact/sales`, which emails the same platform admins before answering (it is the only record of the request).
- Conversations and messages hang off `accountId` (not an organization). Rate limiting is per organization overall (`org:<id>`) or per individual account (`account:<id>`) — see `rateLimitScope`.
- Plans (`PLAN_LIMITS` in `packages/shared-types/src/plans.ts`, `services/api/src/lib/plans.ts`): the organization, or a personal account, has a `plan` (`free` unless a platform admin changes it with `PUT /admin/{organizations,accounts}/:id/plan`) that limits messages per day and different customers written to per calendar month, in Colombian time. Enterprise carries its own `planLimits`, or none. Usage is counted in Redis. Anything new that sends a message for the team must call `reserveSend` before storing it and `release` if it fails; it also applies the 20/hour of the unverified. What customers write never counts. The plan also limits the accounts of an organization (free 1, premium 5, enterprise none): `assertCanAddAccount` in `routes/organizations.ts`; accounts that already exist are never taken away.

Some endpoints (conversations, messages, Ably token issuance) are shared between the agent surface and the customer surface. These use `resolveRequester()` ([services/api/src/middleware/requester.ts](services/api/src/middleware/requester.ts)) instead of a single-role middleware: it accepts an API token (`req.apiToken`/`req.apiAccount`), a Clerk session (`req.user`) or a customer JWT (`req.customerId`) — exactly one ends up set. Use `isStaff(req)` for "user or token", and `loadAuthorizedConversation(req, id, permission)` / `staffAccountIds` to authorise. When adding a new shared route, use `resolveRequester`, not `requireOrgSession`.

### Languages

- The web is written in Spanish: wrap every visible text in `t("…")` (`useT()` in client components, `await getT()` in server ones) and add its translation to `apps/web/lib/texts/en.ts` and `pt.ts`; TypeScript fails while one is missing. Values go in `{0}`, `{1}`…, and elements (links, bold) through `t.rich`. Give constants that hold a text the type `Text` and translate them where they are shown. Dates and numbers use `t.locale`. Never build a sentence by joining pieces.
- The language is in the `lang` cookie, which the API reads too (`lib/language.ts`) to remember the last one each `User` and `Customer` used; without it, the browser's. `Account.language` is applied when the account in use speaks another than the previous one (`useAccountLanguage`) and to whoever opens its link without having chosen; whoever then picks another in `LanguageMenu` keeps it.
- Emails, SMS and notifications go out in the recipient's language (`TEXTS` in `services/api/src/lib/email.ts`, `MessageNotice`); to a customer who has never signed in, in the account's. Previews are stored and published in Spanish (`messagePreview`) and translated when shown (`translatePreview`).
- Flags: `components/Flag.tsx`. Windows has no flag emojis, so `public/fonts/banderas.woff2` (Twemoji) draws them.
- Organizations and accounts have up to 5 `websites` (`packages/shared-types/src/websites.ts`). An account without its own shows its organization's in its public link.

### API route layout

Routes live in `services/api/src/routes/*` and are mounted in [app.ts](services/api/src/app.ts) (the whole app is mounted under `/api` by `server.ts`):

- `GET /accounts/directory` is public (customers browse approved accounts) and is declared before the authenticated `/accounts/:id` routes.
- `webhooks` is mounted **before** `express.json()` because signature verification needs the raw request body — keep any new webhook-style route above the JSON body parser.
- `messages` router mounts at `/` (not `/messages`) because it owns both `/conversations/:id/messages` and top-level `/messages`, `/messages/:id/status`.
- What a requester does with messages and conversations (send, list, search, edit, mark read) lives in `lib/messages.ts` and `lib/conversations.ts`, which throw `HttpError`; the REST routes and the MCP tools both call them.
- `/mcp` (`routes/mcp.ts`, tools in `lib/mcp.ts`) is a stateless MCP server on the official SDK v2 (`@modelcontextprotocol/server`). It accepts only API tokens and builds one server per request with the tools the token's scopes allow. It is mounted before `generalRateLimit` and has its own limits: 300/min per token, failed tokens per IP, and 10 inbox-wide searches/min per token. Anything customers wrote must be returned through `fromCustomers()`, which marks it as data; never return storage keys or signed links. Update the guide when the tools change: `components/settings/McpGuide.tsx`, shown in the organization's API docs and in each account's settings (`/panel/accounts/:id/mcp`).
- Cross-cutting logic (rate limiting, S3 presign, Ably, OTP providers, email, identity resolution) lives in `services/api/src/lib/*`, not inline in routes.

### Messaging flow notes

- Staff (a user with `messages:send` on an account, or an API token) can start a thread with any customer via `POST /messages` with `accountId` (implied for tokens) and `customer: { type, value }` (resolves/creates the customer, find-or-creates the conversation). A customer who has never signed in (`Customer.lastLoginAt` unset) gets an email/SMS heads-up (`lib/customerNotify.ts`).
- `GET /conversations` takes `accountId`, `organizationId` and, for staff, `q` (`lib/conversationSearch.ts`): customer name, message text, or phone. A phone search needs at least 7 digits so staff can't guess a customer's number digit by digit. `Conversation.customerName` is what the account's team calls the customer (`PATCH /conversations/:id`, or `customer.name` in `POST /messages`); never include it in customer responses.
- Organizations and their accounts upload photos to S3 (`lib/avatars.ts`); an organization account without one shows its organization's. A personal account has no photo of its own: it shows its owner's Clerk photo (`User.imageUrl`, refreshed by the `user.updated` webhook and by `POST /users/me/sync`), so change it through Clerk.
- Attachments are validated against the conversation's S3 key prefix, MIME/type match, and the *stored* object size; they can only be sent into an existing thread. Message list responses embed short-lived presigned `url`s.
- Delivery status is recipient-only and monotonic (`sent` → `delivered` → `read`); `POST /conversations/:id/read` bulk-marks read, and the web client only calls it while the tab is visible. Inboxes report `POST /conversations/delivered` for unread threads each time they load (`apps/web/lib/delivered.ts`).
- Sending from the web goes through `apps/web/lib/outbox.ts`: the message shows at once, one per conversation goes out at a time, and a failed one waits for a retry. Every send carries a `clientId`, unique per sender, so a retry returns the stored message instead of a copy. `apps/web/lib/messageList.ts` merges pages, responses and realtime events; never replace the list.
- Limits shared by the web and the API (file sizes, document types, edit/delete windows, pins, forward targets) live in `packages/shared-types/src/limits.ts`. Documents are accepted by extension (`documentMimeType`), never programs or web pages, and are always served as downloads. Voice notes are `audio` attachments with a `waveform`. `apps/web/lib/upload.ts` shrinks photos before sending, which also drops their location data.
- Messages can be edited (15 min) and deleted for everyone (48 h) by the side that wrote them, and forwarded with their own copy of the files. A deleted message keeps its place with `deletedAt` and nothing else; every query that reads message content must leave those out.
- Broadcast lists (`BroadcastList`, `lib/broadcasts.ts`, `/broadcast-lists`, web at `/conversations/difusion`): an account keeps up to 50 lists of up to 100 of its own conversations (`MAX_BROADCAST_MEMBERS`) and writes the same text or sticker to all of them through `sendMessage`, so each member gets it in their own thread, it counts for the plan once per member and stops at the first 429. Each member's `clientId` is the broadcast's plus the conversation id, so a retry writes to no one twice. Only Clerk staff with `messages:send` on the account; not open to API tokens or MCP.
- `ConversationPreference` (pinned, archived, muted) belongs to one person (`favoriteOwner`), not to the account. `GET /conversations` returns the pinned ones first on page one and the archived ones only with `archived=true`.
- Download links are signed as of fixed half-hour moments (`presignDownload`), so the same file keeps the same URL and the browser cache works. `AttachmentView` renews a link that is missing or expired.
- A message can carry `replyTo` (a copied preview, only of a message in the same conversation) and `reactions` (one emoji per side, `PUT /messages/:id/reaction`). Use `messagePreview` (`packages/shared-types`) for any one-line summary of a message.
- Stickers: a message has a `sticker` alone, never with text or attachments. The built-in pack lives in code (`services/api/src/lib/stickers.ts`, ids `mensaju:<slug>`) and its pictures, drawn by `services/api/scripts/build-stickers.mjs`, in `apps/web/public/stickers/mensaju`. Organization admins manage their packs under `/organizations/:id/sticker-packs`; uploads are converted to 512×512 WebP by `sharp` and served from the public `/stickers/:id/image`. Removing one only sets `removedAt`: old messages keep showing it. Platform admins can take one down (`blockedAt`), which hides it everywhere. Both sides may send the stickers of the account's organization, plus their own favorites (`StickerFavorite`).
- Ably: the account uses per-active-user (MAU) pricing, which rejects the plain `ably` package; the API uses `@ably/pubsub-server` and the browser loads the v3 device build from Ably's CDN. Clients only get `subscribe`/`presence` on channels (publishing goes through the API). Each side also subscribes to a notifications channel (`account:<id>:notifications` per readable account, `customer:<id>:notifications`); the web asks `POST /ably/token` for one open conversation (`conversationId`) or for notifications only (`null`); without it a token covers the 200 most recent conversations. Notification channels also carry `typing` and `conversation.status`, published only to the side that needs them. The shared inbox behavior is `apps/web/lib/inboxEvents.ts`; "en línea" is Ably presence on the open conversation.
- Work that continues after a response (push, customer outreach, verification emails) goes through `enqueue` (`lib/jobs.ts`, BullMQ on Redis, one prefix per database name) and is done by `lib/jobHandlers.ts` in the same process. A failed job is tried again up to five times, so a handler must be safe to repeat: fan out with one job per recipient, and give jobs an `id` when they may be queued twice. Don't use fire-and-forget promises for anything that matters.
- Inbox events carry what a row shows (`ConversationChangedEvent`): the web updates that row (`apps/web/lib/conversationList.ts`) and never reloads the list per message.
- HTTP limits (`lib/httpRateLimit.ts`): 600/min per verified user, customer or API token (`limitIdentity`, called by the auth middlewares); requests that never authenticate count per IP. A new way to authenticate must call `limitIdentity`.
- The server holds no state of its own, so several copies can run at once; keep it that way (Redis or MongoDB, not memory).
- Push: `/devices/register` stores tokens; `lib/push.ts` fans out through a `PushTransport`. `lib/pushTransports.ts` implements FCM (HTTP v1) and APNs (HTTP/2) from `FCM_SERVICE_ACCOUNT_JSON` / `APNS_*` env; with neither set it only logs. Browsers use Web Push (`lib/webPush.ts`, service worker in `apps/web/public/sw.js`), which needs no configuration: the VAPID keys are created once and kept in the `Setting` collection, and only endpoints of known push services are accepted. People who muted or archived a conversation are skipped. Dead tokens are deleted on provider rejection.
- Organization invites (`POST /organizations/:id/members/invite`, accepted at `/organizations/invites/accept`) are bound to the invitee's verified Clerk email (`lib/clerkUsers.ts`); `messagesRouter` is mounted at `/`, so it attaches `resolveRequester` per route rather than router-wide (a router-wide guard would reject admin-only routes).

### Data model

Mongoose models in `packages/db/src/models/`: `organization`, `user`, `organizationMember`, `account`, `accountAccess`, `apiToken`, `admin`, `customer`, `customerIdentifier` (a customer can be looked up by phone/email/ID — see `customerIdentifier`), `conversation`, `message`, `device` (push tokens, owned by a `user` or `customer`), `conversationPreference` (in `conversation.ts`), `setting` (values the server creates for itself), `stickerPack`/`sticker`/`stickerFavorite` (in `sticker.ts`), `approvalAuditLog` (tracks admin approve/reject/revoke actions on organizations).

### Deployment

One Railway service built from the repo root (`services/api/railway.json` / `services/api/Dockerfile`) serves web, admin and API on a single port. `/health` answers 503 unless MongoDB and Redis do; on `SIGTERM` the server finishes its requests and jobs before exiting (`lib/lifecycle.ts`, 25 s, under `drainingSeconds`). Redis must not evict keys (`maxmemory-policy noeviction`): it holds the job queue. Database is **MongoDB Atlas** (`MONGODB_URI`, `mongodb+srv://…`; allow the host in Atlas Network Access); dev and production share one cluster, separated by `MONGODB_DB_NAME` (`mensaju_dev` / `mensaju_prod`); Redis from Railway; object storage on AWS S3 or Cloudflare R2 (set `S3_ENDPOINT` + `S3_REGION=auto` for R2; the bucket needs CORS allowing `PUT`/`GET` from the web origin for presigned uploads). `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` must be present at build time. Clerk webhook endpoint: `POST /api/webhooks/clerk` (subscribe it to `user.created`, `user.updated` and `user.deleted`).
