import { Router, type Router as ExpressRouter } from "express";
import { Customer, CustomerIdentifier } from "@messages/db";
import type {
  AuthMethodsResponse,
  ClerkSignInRequest,
  ClerkSignInResponse,
  OAuthCallbackRequest,
  OAuthCallbackResponse,
  RequestOtpRequest,
  VerifyOtpRequest,
  VerifyOtpResponse,
} from "@messages/shared-types";
import { requireOrgSession } from "../middleware/auth.js";
import { customerOfClerkUser } from "../lib/customerClerk.js";
import { checkOtp, otpChannels, sendOtp } from "../lib/otp/channels.js";
import { issueCustomerToken } from "../lib/customerSession.js";
import { normalizeIdentifier, resolveOrCreateCustomer } from "../lib/identity.js";
import { verifyOAuthToken, type OAuthProviderName } from "../lib/oauth.js";
import { requestLanguage } from "../lib/language.js";
import { toCustomerDto } from "../lib/dto.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import { clerkSignInSchema, oauthCallbackSchema, requestOtpSchema, verifyOtpSchema } from "../lib/schemas.js";

export const authRouter: ExpressRouter = Router();

authRouter.get("/methods", (_req, res) => {
  const body: AuthMethodsResponse = { otpChannels: otpChannels() };
  res.json(body);
});

/** A customer who signs in with Clerk. From here on they use a customer session, like the rest. */
authRouter.post(
  "/clerk",
  requireOrgSession(),
  validateBody(clerkSignInSchema),
  asyncHandler(async (req, res) => {
    const { phone, code } = req.body as ClerkSignInRequest;
    const phoneE164 = phone && normalizeIdentifier("phone", phone);
    if (phoneE164) await checkOtp(phoneE164, code!);
    const customer = await customerOfClerkUser(req.clerkUserId!, phoneE164);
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
    const { channel, phone } = req.body as RequestOtpRequest;
    const phoneE164 = normalizeIdentifier("phone", phone);
    await sendOtp(channel, phoneE164, requestLanguage(req));
    res.status(202).json({ ok: true });
  }),
);

authRouter.post(
  "/otp/verify",
  validateBody(verifyOtpSchema),
  asyncHandler(async (req, res) => {
    const { phone, code } = req.body as VerifyOtpRequest;
    const phoneE164 = normalizeIdentifier("phone", phone);
    await checkOtp(phoneE164, code);

    const customer = await resolveOrCreateCustomer("phone", phoneE164);
    customer.lastLoginAt = new Date();
    await customer.save();
    const token = issueCustomerToken(String(customer._id));
    const body: VerifyOtpResponse = { token, customer: toCustomerDto(customer) };
    res.json(body);
  }),
);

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
