import { createHash, randomBytes } from "node:crypto";
import type { QrLogin, QrLoginState } from "@messages/shared-types";
import { env } from "../env.js";
import { createSignInTicket } from "./clerkUsers.js";
import { HttpError } from "./httpError.js";
import { redis } from "./redis.js";

/**
 * Entering the app on a phone by scanning a code shown on the web, where the person is signed in.
 * The web asks for one (`POST /auth/qr`) and shows its `secret` as a QR; the app scans it and says so
 * (`POST /auth/qr/scan`, with the phone's name); the web, which keeps asking (`GET /auth/qr/:id`), asks
 * the person whether to let that phone in (`POST /auth/qr/:id/approve`); and the app, which keeps
 * asking too (`POST /auth/qr/status`), then gets a Clerk sign-in ticket, once. A photo of the code is
 * worth nothing without that approval. Everything lives in Redis for a few minutes.
 */
const TTL_SECONDS = 3 * 60;
/** Longest phone name kept. */
const DEVICE_MAX = 80;

interface Stored {
  clerkUserId: string;
  state: QrLoginState;
  device?: string;
}

const idKey = (id: string) => `qr-login:id:${id}`;
/** Only a hash of the secret is kept: the key itself would let anyone who reads Redis scan it. */
const secretKey = (secret: string) => `qr-login:secret:${createHash("sha256").update(secret).digest("base64url")}`;

async function read(id: string): Promise<Stored> {
  const stored = await redis.get(idKey(id));
  if (!stored) throw new HttpError(410, "login_expired");
  return JSON.parse(stored) as Stored;
}

async function write(id: string, login: Stored): Promise<void> {
  // "KEEPTTL" would be nicer, but the expiry is short and moving it back a little is harmless.
  await redis.set(idKey(id), JSON.stringify(login), "EX", TTL_SECONDS);
}

export async function startQrLogin(clerkUserId: string): Promise<QrLogin> {
  const id = randomBytes(24).toString("base64url");
  const secret = randomBytes(32).toString("base64url");
  await write(id, { clerkUserId, state: "waiting" });
  await redis.set(secretKey(secret), id, "EX", TTL_SECONDS);
  return {
    id,
    // A link, so a camera that is not the app's lands on a page that says what to do (`/qr`). The
    // secret goes after `#`, which browsers never send to a server.
    content: `${env.webBaseUrl.replace(/\/$/, "")}/qr#${secret}`,
    expiresAt: new Date(Date.now() + TTL_SECONDS * 1000).toISOString(),
  };
}

/** What the web shows while it waits: the code was scanned, by which phone. Only its own person asks. */
export async function qrLoginStatusForWeb(id: string, clerkUserId: string): Promise<{ state: QrLoginState; device?: string }> {
  const login = await read(id);
  if (login.clerkUserId !== clerkUserId) throw new HttpError(410, "login_expired");
  return { state: login.state, device: login.device };
}

export async function decideQrLogin(id: string, clerkUserId: string, approve: boolean): Promise<void> {
  const login = await read(id);
  if (login.clerkUserId !== clerkUserId) throw new HttpError(410, "login_expired");
  // Only a scanned code can be approved: the person must see which phone they let in.
  if (approve && login.state !== "scanned") throw new HttpError(409, "login_not_ready");
  await write(id, { ...login, state: approve ? "approved" : "rejected" });
}

async function idOfSecret(secret: string): Promise<string> {
  const id = await redis.get(secretKey(secret));
  if (!id) throw new HttpError(410, "login_expired");
  return id;
}

/** The app scanned the code. A code is scanned once: a second phone gets `409 login_taken`. */
export async function scanQrLogin(secret: string, device: string): Promise<void> {
  const id = await idOfSecret(secret);
  const login = await read(id);
  if (login.state !== "waiting") throw new HttpError(409, "login_taken");
  await write(id, { ...login, state: "scanned", device: device.trim().slice(0, DEVICE_MAX) || "?" });
}

/** What the app learns while it waits; once approved, the ticket, which it gets only once. */
export async function qrLoginStatusForApp(secret: string): Promise<{ state: QrLoginState; signInTicket?: string }> {
  const id = await idOfSecret(secret);
  const login = await read(id);
  if (login.state !== "approved") return { state: login.state };
  // Taken before the ticket is made, so two requests at once can't both get one.
  if (!(await redis.getdel(idKey(id)))) throw new HttpError(410, "login_expired");
  await redis.del(secretKey(secret));
  return { state: "approved", signInTicket: await createSignInTicket(login.clerkUserId) };
}
