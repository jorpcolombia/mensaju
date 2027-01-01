import { Router, type Router as ExpressRouter } from "express";
import { Customer, CustomerIdentifier } from "@messages/db";
import type {
  AuthMethodsResponse,
  ClerkSignInRequest,
  ClerkSignInResponse,
  OAuthCallbackRequest,
  OAuthCallbackResponse,
  QrLogin,
  QrLoginAppStatus,
  QrLoginScanRequest,
  QrLoginWebStatus,
  RequestOtpRequest,
  VerifyOtpRequest,
  VerifyOtpResponse,
  WhatsAppLogin,
  WhatsAppLoginStatusResponse,
} from "@messages/shared-types";
import { requireOrgSession } from "../middleware/auth.js";
import { customerOfClerkUser, signInTicketFor } from "../lib/customerClerk.js";
import {
  decideQrLogin,
  qrLoginStatusForApp,
  qrLoginStatusForWeb,
  scanQrLogin,
  startQrLogin,
} from "../lib/qrLogin.js";
import { provenPhone } from "../lib/phoneProof.js";
import { takeReviewSignIn } from "../lib/reviewAccess.js";
import { otpChannels, sendOtp } from "../lib/otp/channels.js";
import { assertHuman, captchaSiteKey } from "../lib/captcha.js";
import { issueCustomerToken } from "../lib/customerSession.js";
import { normalizeIdentifier, resolveOrCreateCustomer } from "../lib/identity.js";
import { verifyOAuthToken, type OAuthProviderName } from "../lib/oauth.js";
import { requestLanguage } from "../lib/language.js";
import {
  isWhatsAppLoginReady,
  startWhatsAppLogin,
  whatsAppLoginEnabled,
} from "../lib/whatsappLogin.js";
import { toCustomerDto } from "../lib/dto.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import {
  clerkSignInSchema,
  oauthCallbackSchema,
  qrLoginScanSchema,
  qrLoginStatusSchema,
  requestOtpSchema,
  verifyOtpSchema,
  whatsappLoginStatusSchema,
} from "../lib/schemas.js";

export const authRouter: ExpressRouter = Router();

authRouter.get("/methods", (_req, res) => {
  const body: AuthMethodsResponse = {
    otpChannels: otpChannels(),
    whatsappLogin: whatsAppLoginEnabled(),
    captchaSiteKey: captchaSiteKey(),
  };
  res.json(body);
});

/** Signing in by writing to Mensaju's WhatsApp: lib/whatsappLogin.ts. */
authRouter.post(
  "/whatsapp/start",
  asyncHandler(async (req, res) => {
    const body: WhatsAppLogin = await startWhatsAppLogin(requestLanguage(req));
    res.status(201).json(body);
  }),
);

authRouter.post(
  "/whatsapp/status",
  validateBody(whatsappLoginStatusSchema),
  asyncHandler(async (req, res) => {
    const body: WhatsAppLoginStatusResponse = { ready: await isWhatsAppLoginReady(req.body.id) };
    res.json(body);
  }),
);

/** A customer who signs in with Clerk. From here on they use a customer session, like the rest. */
authRouter.post(
  "/clerk",
  requireOrgSession(),
  validateBody(clerkSignInSchema),
  asyncHandler(async (req, res) => {
    const proof = req.body as ClerkSignInRequest;
    const phone = proof.code || proof.whatsappLoginId ? await provenPhone(proof) : undefined;
    const customer = await customerOfClerkUser(req.clerkUserId!, phone);
    const body: ClerkSignInResponse = {
      token: issueCustomerToken(String(customer._id)),
      customer: toCustomerDto(customer),
    };
    res.json(body);
  }),
);

authRouter.post(
  "/otp/request",
  validateBody(requestOtpSchema),
  asyncHandler(async (req, res) => {
    const { channel, phone, captchaToken } = req.body as RequestOtpRequest;
    const phoneE164 = normalizeIdentifier("phone", phone);
    // Each code costs a message: a robot must not be able to send them to any number.
    await assertHuman(req, captchaToken);
    await sendOtp(channel, phoneE164, requestLanguage(req));
    res.status(202).json({ ok: true });
  }),
);

authRouter.post(
  "/otp/verify",
  validateBody(verifyOtpSchema),
  asyncHandler(async (req, res) => {
    const proof = req.body as VerifyOtpRequest;
    const reviewPhone = await takeReviewSignIn(proof);
    const phoneE164 = reviewPhone ?? (await provenPhone(proof));

    const customer = await resolveOrCreateCustomer("phone", phoneE164);
    customer.lastLoginAt = new Date();
    await customer.save();
    const token = issueCustomerToken(String(customer._id));
    // Reviewers stay a customer: with a Clerk user they could open organizations.
    const signInTicket = reviewPhone ? undefined : await signInTicketFor(customer, phoneE164);
    const body: VerifyOtpResponse = { token, customer: toCustomerDto(customer), signInTicket };
    res.json(body);
  }),
);

/** Entering the app on a phone with a QR the web shows: lib/qrLogin.ts. */
authRouter.post(
  "/qr",
  requireOrgSession(),
  asyncHandler(async (req, res) => {
    const body: QrLogin = await startQrLogin(req.clerkUserId!);
    res.status(201).json(body);
  }),
);

authRouter.post(
  "/qr/scan",
  validateBody(qrLoginScanSchema),
  asyncHandler(async (req, res) => {
    const { secret, device } = req.body as QrLoginScanRequest;
    await scanQrLogin(secret, device);
    res.status(204).end();
  }),
);

authRouter.post(
  "/qr/status",
  validateBody(qrLoginStatusSchema),
  asyncHandler(async (req, res) => {
    const body: QrLoginAppStatus = await qrLoginStatusForApp(req.body.secret);
    res.json(body);
  }),
);

authRouter.get(
  "/qr/:id",
  requireOrgSession(),
  asyncHandler(async (req, res) => {
    const body: QrLoginWebStatus = await qrLoginStatusForWeb(String(req.params.id), req.clerkUserId!);
    res.json(body);
  }),
);

for (const [action, approve] of [["approve", true], ["reject", false]] as const) {
  authRouter.post(
    `/qr/:id/${action}`,
    requireOrgSession(),
    asyncHandler(async (req, res) => {
      await decideQrLogin(String(req.params.id), req.clerkUserId!, approve);
      res.status(204).end();
    }),
  );
}

authRouter.post(
  "/oauth/:provider/callback",
  validateBody(oauthCallbackSchema),
  asyncHandler(async (req, res) => {
    const provider = req.params.provider as OAuthProviderName;
    const { providerToken } = req.body as OAuthCallbackRequest;

    let identity;
    try {
      identity = await verifyOAuthToken(provider, providerToken);
    } catch (err) {
      console.error("OAuth verification failed", err);
      return res.status(401).json({ error: "invalid_provider_token" });
    }

    // Prefer resolving by email when the provider supplies one (Google/Apple);
    // fall back to the opaque provider id (e.g. Apple private relay) — plan §3.
    let customer = identity.email
      ? await (async () => {
          const existing = await CustomerIdentifier.findOne({
            type: "email",
            value: normalizeIdentifier("email", identity.email!),
          });
          return existing ? Customer.findById(existing.customerId) : null;
        })()
      : null;

    if (!customer) {
      customer = await Customer.findOne({
        authProviders: { $elemMatch: { provider, providerUserId: identity.providerUserId } },
      });
    }

    if (!customer) {
      customer = identity.email
        ? await resolveOrCreateCustomer("email", identity.email)
        : await Customer.create({ authProviders: [] });
    }

    customer.lastLoginAt = new Date();
    const alreadyLinked = customer.authProviders.some(
      (p) => p.provider === provider && p.providerUserId === identity.providerUserId,
    );
    if (!alreadyLinked) {
      customer.authProviders.push({
        provider,
        providerUserId: identity.providerUserId,
        linkedAt: new Date(),
      });
    }
    await customer.save();

    const token = issueCustomerToken(String(customer._id));
    const body: OAuthCallbackResponse = { token, customer: toCustomerDto(customer) };
    res.json(body);
  }),
);
