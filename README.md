# Mensaju

Mensaju is a WhatsApp-style messaging platform that lets **approved organizations** send real-time messages to their customers and receive replies, all from one shared conversation thread per customer. It runs on the **Web** (installable on phones) and as a native **Android** app; a native **iOS** app is being built (see [Status](#status)). What comes next, by priority, is in [ROADMAP.md](ROADMAP.md).

## Platforms

- **Web** app — in production: the staff console, the customer inbox (one door at `/login`, one inbox at `/conversations`) and the admin panel, installable as an app on phones.
- **Android** app — native (Kotlin, Jetpack Compose), for customers and staff: inbox, conversations, photos, videos, documents, voice notes, stickers, location and contacts, notifications. See [apps/android](apps/android/README.md).
- **iOS** app — native (Swift, SwiftUI), for customers and teams; not published yet ([apps/ios](apps/ios/README.md)).

Every client shares the same conversations, message history, and account in real time — a message sent or received on one shows up instantly on the others.

## Core Concepts

### Organizations, accounts and API tokens

Customers talk to **accounts**: a name, photo and description, like a WhatsApp business profile. An account belongs either to an organization or to a single individual.

- An **organization** (a company) starts with one account of its own name and can have **many accounts** — e.g. "Sales", "Support", "Billing".
- An organization has **one or more organization admins** and any number of plain members. Admins use the organization panel (`/panel`) to manage every account of the organization: change its photo, name and description, choose **which members may read (and optionally send) its messages**, and manage its API tokens. Plain members see only the accounts they were granted access to; members without a grant can't see the account at all.
- An **individual** has a single personal account that only that one user can access (no sharing). Its photo is the user's own profile photo in Clerk.
- Each account can have **many API tokens** (`Authorization: Bearer snd_…`) for server-to-server use. Every token has its own permissions (`messages:read`, `messages:send`), can expire and can be revoked; the secret is shown once at creation.
- An account can be connected to an **AI assistant** (any MCP client that can send a fixed header) with one of those tokens, to read, search and answer its conversations within the token's permissions (see [MCP server](#mcp-server)).
- Login is Clerk, but **Clerk Organizations are not used**: every user signs in independently and all organization / membership / account access control lives in this application.
- A newly registered organization starts **unapproved**.
- A platform **admin** must manually verify and approve an organization before it gets full sending privileges (see [Approval & Rate Limiting](#approval--rate-limiting)). The status applies to all of the organization's accounts.

### Customers

Customers are the people organizations message. A customer is identified by **any one** of the following:

- **Phone number** (as in WhatsApp)
- **Email address**
- **Identification number** (e.g. national ID, passport, or other government ID)

Whichever identifier is used, the platform resolves it to a single customer profile, so all messages to/from that customer live in one conversation history, regardless of which identifier was used to reach them.

A phone or email is tied to a person only once they verify it (a code, or their verified Clerk email). A customer who has never signed in gets an email or SMS heads-up when a team writes to them first. Identification numbers can't be verified yet, so nobody can see a thread started only by ID number; the form, the API docs and the MCP tool say so (see [ROADMAP.md](ROADMAP.md)).

A person who works for an organization can also be its customer, or another's: the staff inbox (`/conversations`) shows, next to the conversations of their accounts, those that organizations started with them, once their phone is verified.

### Conversations

- Each account–customer pair has one ongoing conversation thread.
- Messaging is bidirectional and real-time: the customer can reply, and the organization sees the reply appear live.
- Either side can start: staff write to a phone, email or ID number; customers find in the public directory (`/directory`, searchable) the approved accounts that chose to show there, which none does by default, or through an account's link.
- The team can give each customer a name of its own (never shown to the customer) and search its inbox by that name, by message text or by phone (7 digits or more).

## Messaging Features

- **Real-time delivery** — messages appear instantly on both sides.
- **Rich media attachments** — a single message can include multiple attachments at once, in any combination of:
  - Images
  - Videos
  - Audio clips, and voice notes recorded in the chat
  - Documents (PDF, Office, ZIP…), always downloaded, never opened as web pages

  Limits: images 15 MB, video 100 MB, audio 25 MB, documents 100 MB. Photos are shrunk, and their location data removed, before they are sent.
- **Stickers** — a built-in Mensaju pack, plus the packs each organization uploads; both sides can send them and keep favorites.
- **Replies, emojis and reactions** — quote a message, pick emojis by name, and react with one emoji per side.
- **Instant sending** — a message shows as soon as it is sent, and waits to be retried if there is no connection.
- **Edit, delete and forward** — text can be edited for 15 minutes and any message deleted for everyone for 48 hours.
- **Presence** — each side sees when the other is online, writing or recording.
- **Notifications** — web push, sound and an unread count in the tab's title and the installed app's icon. The web app can be installed on phones, separately for customers and for staff.
- **Organizing** — each person can pin, mute and archive their conversations, and search inside one.
- **Delivery status** — messages show basic sent / delivered / read status. A customer can hide their read receipts and their last seen, which the team otherwise sees in the thread.
- **Link previews, locations and contacts** — links show a card with their title and picture; either side can share a place on a map or a contact card.
- **Starred messages, media gallery, mark as unread** — each person stars messages and finds them again; a conversation's photos, videos, documents and links are gathered in one place.
- **Polls, buttons and lists** — either side can send a poll; the team can send up to 3 buttons or a list of up to 10 options, which the customer answers with a tap.
- **Disappearing and view-once messages** — either side can make new messages disappear after 24 hours, 7 days or 90 days; a photo or video can be sent to be opened once.

## Team tools

- **Quick replies** — typing `/` in the composer offers the account's saved answers, with `{nombre}` filled in.
- **Labels** — colored labels on conversations, to filter the inbox.
- **Greeting and away messages** — sent on their own to a new customer, or outside the business hours set per day; they don't count toward the plan.
- **Scheduled messages** — a text left to go out later, from a minute to 90 days ahead.
- **Internal notes** — notes among the messages that only the team sees, mentioning members who then get a notification.
- **Broadcast lists** — up to 50 lists per account, of people it already talks to; one message goes to each of them in their own conversation. People can be added by phone, email or ID document, or from an Excel or CSV file.
- **The contact's own identifier** — the team can give each contact an identifier of its own (a customer code), never shown to the customer, and write to many people at once from a spreadsheet.

Every one of these is also in the REST API for API tokens, and most in the MCP server.

## Message requests, blocking and reports

- When an account writes **first** to someone, it reaches them as a **message request**, in a *Solicitudes* tab of their inbox apart from their chats. The account can send at most 3 messages until the person accepts it, by writing back or pressing *Aceptar*, and it doesn't see whether they were read. A person gets new requests from at most 2 accounts a day (`429 customer_requests_exceeded`).
- The person can **block** the account: it can't write to them any more (its sends answer `blocked_by_customer`) until they unblock it from *Tu cuenta* (`/account`).
- They can also **report** it, with a reason and an optional note, and block it at the same time. The platform admins are emailed and review the reports at `/admin/reports`, with the last messages of the conversation as they were when it was reported.

## Webhooks

Each account can have up to 5 webhooks (in its settings, beside its API keys): Mensaju posts to that https address, signed with HMAC-SHA256, when a message is created or changed, when the customer reads, accepts a request, or blocks or unblocks the account, when someone votes in a poll, a conversation's labels change, disappearing messages are turned on or off, the team leaves an internal note, or someone opens the account's link (`link.visited`). Failed deliveries are retried; every try is shown for a week, and a webhook that fails 50 times in a row is turned off. Only public addresses are reached. The format is in the public API documentation (`/docs#webhooks`).

## A customer's own data

From *Tu cuenta* (`/account`) a customer downloads everything Mensaju keeps about them (a JSON file) or deletes it: their phone numbers and emails, and their conversations with every account, files included, also for those accounts. Their sessions end at once. Reports they made stay, without them.

## Public site

The home page (`/`, with industries and use cases), the comparisons with other messaging apps (`/compare/<app>`), the plans (`/pricing`), the API documentation (`/docs`), the terms (`/terms`) and the data policy (`/privacy`) are public, with the same footer. Account links (`/m/<name>`) are public too.

## Approval & Rate Limiting

To prevent spam and abuse before an organization is verified:

- **Unapproved organizations** are limited to sending **no more than 20 messages per hour** — in total, across all of their accounts and tokens. An unapproved individual account has its own 20/hour cap.
- Once an **admin approves** the organization, this limit is lifted and the organization can message up to what its plan allows.
- If an organization is later suspended or rejected, it reverts to the rate-limited (or blocked) state.
- Individual accounts are verified the same way, from the admin panel's "Personal accounts" queue.
- **Asking for verification:** an organization admin (or the owner of a personal account) presses *Request verification* in `/panel`, with an optional note for the reviewers. The platform admins are emailed, the request shows first in their queue, and the owners are emailed the decision (with the reviewer's note). A rejected organization can ask again; a suspended one has to be reinstated first.

## Account links

Each account has a link, like WhatsApp's `wa.me`, for its website or social networks. A verified organization's accounts have `/m/<organization>/<channel>`, where the channel is chosen in the account's **Enlace** section; until the organization is verified the link is a random sequence. A personal account chooses its whole `/m/<name>`. A link that changes keeps working, and the link with the account's id always works too. Whoever opens it sees the account and whether it is verified, signs in if needed, and lands in the conversation. `?text=…` leaves a message written for them to send, and `utm_*` tag the campaign: each visit is kept, shown to the team in the chat info, listed by `GET /link-visits` and sent as the `link.visited` webhook. Accounts can also set their country and time zone in **Perfil**.

## How customers sign in

With Clerk (Google or an email code), and the first time they also give their phone and confirm it with a code that Clerk sends. Their conversations are the ones written to that phone or to their verified email. Clerk needs, in **each** instance: the phone number enabled but not required at sign-up, and the countries to send to enabled under SMS (only the US and Canada are by default). In production, Clerk's SMS need a paid plan. Where WhatsApp or the SMS API is configured, customers can also enter with a code to their phone and nothing else. WhatsApp is also the first choice to confirm the phone of someone who signed in with Clerk, with Clerk's SMS as the other one.

### Codes by WhatsApp

They come from Mensaju's line through [Atria](https://tryatria.ai), in the template `codigo_verificacion` (Spanish, English and Portuguese, ids in `services/api/src/lib/otp/whatsappProvider.ts`). Atria only delivers the message: the codes are made, kept for 10 minutes and checked here.

It needs `ATRIA_CLIENT_ID` and `ATRIA_CLIENT_SECRET`, from Atria's panel (**Configuración → API Tokens**). The app offers WhatsApp as soon as both are there. A code that Atria accepted but never arrived shows its state in Atria's panel.

### Signing in by writing to WhatsApp

The page shows a code (`MJ-…`), the person sends it to Mensaju's WhatsApp from their phone, and the page gets in by itself. It needs no template. It appears once `ATRIA_WEBHOOK_SECRET` is set (a long random text), and Atria has to call Mensaju for **each message the line receives** (never for those it sends):

```http
POST https://mensaju.com/api/webhooks/atria
Authorization: Bearer <ATRIA_WEBHOOK_SECRET>
Content-Type: application/json

{ "contactid": "573001234567", "text": "Quiero entrar a Mensaju con mi código MJ-7K2QXP…" }
```

`contactid` must be the number WhatsApp says the message comes from, never something the person can write. Mensaju answers `{ "handled": true, "reply": "…" }` when it was a code, and Atria sends `reply` back to the person; with `{ "handled": false }` the message is for someone else. Whoever has the secret can sign in as any customer, so keep it only in Doppler and Atria.

## Languages

The web app, emails and notifications are in Spanish, English and Portuguese. Each person sees the app in their browser's language until they choose another from the menu with the flag. Each account can also set one: it applies to those who use the account and to customers who open its link, and anyone can still choose their own. Emails and notifications go out in the language the person last used.

## Plans

Each organization (with all its accounts) or personal account has a plan. The public page is `/pricing`.

| Plan | Contacts per month | Messages per day | Accounts per organization | People per broadcast list |
|---|---|---|---|---|
| **Free** (default) | 500 | 100 | 1 | 50 |
| **Premium** | 5,000 | 1,000 | 5 | 500 |
| **Enterprise** | As agreed, or no limit | As agreed, or no limit | No limit | As agreed, up to 1,000 |

- A contact is each different customer the team writes to in a calendar month. Messages are those the team sends, API tokens and MCP included; what customers write never counts and is never blocked.
- At the limit, new messages are refused; with the monthly contacts used up, the team can still write to those already contacted that month. Days and months follow Colombian time. An organization with more accounts than its plan allows keeps them, but can't add another.
- There is no online payment: the page's form emails the platform admins, who assign the plan in the admin panel. Organization admins see their plan and usage in its **Plan** section.

## Admin Panel

A separate **admin session**, isolated from regular organization/customer accounts, provides oversight of the platform:

- Review organizations and personal accounts that asked to be verified (requests are listed first, oldest request first), including the accounts an organization verification covers.
- Approve or reject a verification request, with a note that is emailed to the owners.
- View and revoke (suspend) the approval status of an already-approved organization or personal account, and reinstate it later.
- Choose the plan of an organization or personal account, with its own limits for Enterprise.
- Take down an organization's sticker that breaks the rules; it disappears everywhere.
- Review the accounts customers reported, and dismiss the report or act on it (suspending is done on the account's page).
- Search organizations, accounts (also by their owner's name) and reports from one box.
- Every request, decision and change of plan is kept in an audit trail.

Admins are the Clerk users listed in `services/api/src/config/admins.ts` (plus `ADMIN_CLERK_USER_IDS`).

## User Roles Summary

| Role | Can do |
|---|---|
| **Customer** | Receive messages from organizations; accept, block or report those that write first; reply with text and media; download or delete their data; identified by phone, email, or ID number |
| **Organization admin** | Everything below for every account of the organization, plus: create accounts, edit account profiles and photos, choose which members can read/send each account, invite/remove members and other admins, create/revoke API tokens |
| **Organization member** | Read and/or send messages on the accounts they were granted (read-only or read+send) |
| **Individual** | Owns exactly one personal account that only they can use, with its own API tokens |
| **API token** | Acts as one account with the scopes it was given (`messages:read`, `messages:send`) |
| **Admin** | Review, approve, reject, and revoke the verification of organizations and personal accounts; choose plans; take down stickers; review reports |

## Decisions confirmed

- The 20/hour limit of unverified senders is per organization overall (or per personal account), not per account or token.
- Customers can write to an account first, unless the account is blocked.
- Customers use the web app (and, later, the native apps) and sign in with Clerk, a phone code or a code sent to Mensaju's WhatsApp.
- Attachment limits are those in `packages/shared-types/src/limits.ts` (above).

## Repository Layout

This is a pnpm/Turborepo monorepo implementing the architecture above:

```
apps/
  web/       # Next.js — staff console, /panel settings, customer inbox at /conversations,
             # admin panel at /admin, public pages
  ios/       # Native iPhone app (Swift, SwiftUI, XcodeGen; outside pnpm/turbo)
  android/   # Native Android app (Kotlin, Jetpack Compose, Gradle; outside pnpm/turbo)
services/
  api/       # The deployable monolith: REST API under /api, MCP server, job
             # queue, and the Next.js app above, in one process
packages/
  shared-types/  # API contract, domain types, plans and limits shared by web and api;
                 # fixtures/ holds cases the API and the Android app are both tested against
  db/            # Mongoose models
  e2e/           # Playwright end-to-end tests (pnpm test:e2e, not in CI)
brand/       # Logo, icons and social-media pictures
scripts/     # Local setup
```

## Development

Requires `pnpm` (`pnpm@11.20.0`) and Node `>=22`. Requires local MongoDB
and Redis (or point `MONGODB_URI`/`REDIS_URL` at hosted instances), plus
Clerk (one app; admins listed in `services/api/src/config/admins.ts`), Ably, S3, Onurix (SMS), Atria (WhatsApp),
Resend (email), Cloudflare Turnstile (production only) and KLIPY (GIFs) credentials to exercise everything end-to-end.

### Quick start

```bash
pnpm install
bash scripts/setup-local-env.sh   # copies .env files + starts Mongo/Redis via docker compose
pnpm dev                          # builds the packages and runs the monolith on :3000 (or `pnpm dev:doppler`, below)
```

`scripts/setup-local-env.sh` prints which env vars still need to be
filled in by hand (Clerk keys, Ably, S3, SMS/WhatsApp) after it runs.

### Manual setup

```bash
pnpm install
cp services/api/.env.example services/api/.env      # then fill in secrets
cp apps/web/.env.example apps/web/.env.local

docker compose up -d mongo redis   # or point MONGODB_URI/REDIS_URL at hosted instances

pnpm --filter @messages/api dev      # monolith on :3000 — web, /admin and the REST API under /api
```

### Secrets with Doppler (recommended)

Instead of `.env` files, secrets can live in [Doppler](https://doppler.com). The
monolith is one process, so a single Doppler config holds every variable from
`services/api/.env.example` and `apps/web/.env.example`. `doppler.yaml` links this
repo to project `mensaju`, config `dev`.

```bash
# once: install the CLI (Windows: winget install doppler.doppler / scoop install doppler)
doppler login
doppler setup                      # reads doppler.yaml → mensaju / dev

# optional: import an existing .env into the dev config
doppler secrets upload services/api/.env
doppler secrets upload apps/web/.env.local

pnpm dev:doppler                   # builds db/shared-types, then runs the monolith with secrets injected
```

Environments: create configs `dev`, `stg` and `prd` in the `mensaju` project.
Dev and production share one MongoDB Atlas cluster but use different databases: set
`MONGODB_DB_NAME` to `mensaju_dev` in `dev` and `mensaju_prod` in `prd`.
`NODE_ENV=production`, the production Clerk keys, `WEB_BASE_URL` and a long random
`CUSTOMER_JWT_SECRET` belong in `prd` only.

**Production (Railway):** use Doppler's Railway integration (Doppler → project
`mensaju` → `prd` → Integrations → Railway) to sync `prd` into the Railway service's
variables. Railway exposes those at build time too, so `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
is inlined correctly, and every change in Doppler triggers a redeploy. No build or start
command changes are needed. To run outside Railway instead, give the host a Doppler
service token (`DOPPLER_TOKEN`) and start with `pnpm start:doppler`.

CI does not need Doppler: it builds with a placeholder Clerk key and tests use fakes.
The Android app has its own workflow (`.github/workflows/android.yml`): unit tests and a
debug build. So does the iOS app
(`.github/workflows/ios.yml`): a build on a Mac, and its tests on a simulator. Both run only when
started by hand: the Actions tab, or `gh workflow run android.yml --ref <branch>`.

## Status

Implemented, deployed on Railway and covered by API tests (unit + integration against
an in-memory MongoDB) and a few Playwright end-to-end tests:

- Organizations with several accounts, members, invites and per-account permissions; personal accounts.
- Customers signing in with Clerk plus a verified phone, a phone code (SMS via Onurix or WhatsApp via
  Atria) or by writing a code to Mensaju's WhatsApp; Google and Apple through Clerk.
- Staff- and customer-initiated conversations, attachments, voice notes, stickers, replies, reactions,
  edit/delete/forward, delivery/read status, presence and typing, pin/mute/archive, inbox search.
- Verification requests and decisions, plans with daily/monthly limits, the 20/hour cap for the unverified.
- Realtime via Ably, Web Push, FCM/APNs transports, a durable job queue (BullMQ).
- API tokens, the MCP server, outgoing webhooks, hand-written public API docs at `/docs`.
- Message requests, blocking and reporting accounts, and a customer's download and deletion of their data.
- Spanish, English and Portuguese across the web, emails, SMS and notifications.

Not done / not verifiable without more tooling:

- **iOS app** builds and its customer screens are tested on a simulator against a made-up API. It has not been
  tried on an iPhone nor with real Clerk, Ably or push: it needs an Apple Developer account (see `apps/ios/CLAUDE.md`).
- **Android app** builds and was tried on an emulator against the local server (sign-in,
  inbox, text, photos, videos, documents, voice notes, stickers, location, contacts, reactions,
  realtime, notifications). Push with the app closed needs a Firebase project
  (`google-services.json`, `FCM_SERVICE_ACCOUNT_JSON`), and it doesn't yet create polls,
  forward, or have the team tools. Team sign-in in release builds needs Clerk's Native API turned on
  in the production instance, and the R8 release build hasn't been tried end to end on a phone; see
  [apps/android/CLAUDE.md](apps/android/CLAUDE.md).
- **Push** works in browsers (Web Push, checked with Chrome). For the native apps it is
  implemented server-side but has not been exercised against real Firebase/Apple credentials.
- **Real-service paths** (Clerk, Ably, S3, SMS/WhatsApp, Resend) are only exercised
  through fakes in tests.
- **SMS go through Onurix** (`services/api/src/lib/onurix.ts`): sign-in codes are made, sent and
  checked by a 2FA app of type SMS created in Onurix's portal (`ONURIX_APP_NAME`), which sets the
  text, length and duration of the code, in one language; the heads-up to new customers is a plain
  SMS in their language. Onurix only answers to registered IPs ("Seguridad API"): the server needs a
  fixed outgoing IP registered there.

## MCP server

`/api/mcp` is a remote [MCP](https://modelcontextprotocol.io) server (Streamable HTTP, stateless) built with the
official TypeScript SDK. It takes an account's API token in `Authorization: Bearer snd_…` and offers only the tools
that token allows (26 tools, in `services/api/src/lib/mcp.ts`):

- always: `get_account`;
- with `messages:read`: `list_conversations`, `get_messages`, `search_messages`, `list_labels`, `list_link_visits`, `mark_as_read`;
- with `messages:send`: `reply`, `start_conversation`, `edit_message`, `send_poll`, `schedule_message`, `list_scheduled_messages`,
  `cancel_scheduled_message`, `list_notes`, `add_note`, `list_quick_replies`, `set_conversation_labels`, and the broadcast lists:
  `list_broadcast_lists`, `get_broadcast_list`, `create_broadcast_list`, `rename_broadcast_list`, `delete_broadcast_list`,
  `add_to_broadcast_list`, `remove_from_broadcast_list`, `send_to_broadcast_list`.

Any MCP client that can send a fixed header works. For example, in Claude Code:

```bash
claude mcp add --transport http mensaju https://YOUR_HOST/api/mcp --header "Authorization: Bearer snd_…"
```

In claude.ai and the Claude apps, add it as a custom connector with the **API key** sign-in method; the server must be
reachable from the internet over HTTPS. Clients that only support OAuth, such as ChatGPT, can't connect yet. The guide for users
is "IA y MCP" in each account's settings (`/panel/accounts/:id/mcp`) and in the public API documentation (`/docs`).

Tests drive it with a real MCP client, and Claude Code has connected to it. It has not been tried from claude.ai.

## Deployment

Single deployable: `services/api` runs the REST API (under `/api`) and serves the
Next.js app from `apps/web` (org console, customer inbox, admin panel at
`/admin`) from one process on one port. Target is **Railway** (see
`services/api/railway.json` / `Dockerfile`) with **MongoDB Atlas** (`MONGODB_URI`),
Railway Redis (keep its `maxmemory-policy` at `noeviction`: it holds the queue of notifications and emails), and S3 on AWS or Cloudflare R2 (`S3_ENDPOINT=https://<account_id>.r2.cloudflarestorage.com`, `S3_REGION=auto`). Clerk webhook: `POST /api/webhooks/clerk`.

The Railway service `Mensaju-App` builds `services/api/Dockerfile` from the repo root: an image with production dependencies only, run as the `node` user, with a `HEALTHCHECK` on `/health`. In production the server refuses to start while a required variable is missing, and logs through pino; errors also go to Sentry when `SENTRY_DSN` is set. Its health check, draining time and restart policy are set on the service itself, with the same values as `railway.json` (Railway no longer reads that file for new services).
