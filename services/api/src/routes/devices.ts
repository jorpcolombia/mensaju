import { Router, type Router as ExpressRouter } from "express";
import { Device } from "@messages/db";
import type { RegisterDeviceRequest, WebPushKeyResponse } from "@messages/shared-types";
import { resolveRequester } from "../middleware/requester.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import { registerDeviceSchema, unregisterDeviceSchema } from "../lib/schemas.js";
import { webPushKeys } from "../lib/webPush.js";

export const devicesRouter: ExpressRouter = Router();

devicesRouter.use(resolveRequester);

/** What a browser needs to subscribe to notifications. */
devicesRouter.get(
  "/web-push-key",
  asyncHandler(async (_req, res) => {
    const body: WebPushKeyResponse = { publicKey: (await webPushKeys()).publicKey };
    res.json(body);
  }),
);

/** Registers (or re-assigns) a push token for the signed-in agent or customer. */
devicesRouter.post(
  "/register",
  validateBody(registerDeviceSchema),
  asyncHandler(async (req, res) => {
    const { platform, token, keys } = req.body as RegisterDeviceRequest;
    // Push goes to people, not API tokens, so only signed-in users and customers register devices.
    if (req.apiToken) return res.status(403).json({ error: "forbidden" });
    const owner = req.user
      ? { ownerType: "user" as const, ownerId: req.user._id }
      : { ownerType: "customer" as const, ownerId: req.customerId };

    // A token belongs to one device at a time; if the phone changed hands, it follows the latest sign-in.
    await Device.findOneAndUpdate({ token }, { ...owner, platform, token, keys }, { upsert: true });
    res.json({ ok: true });
  }),
);

devicesRouter.post(
  "/unregister",
  validateBody(unregisterDeviceSchema),
  asyncHandler(async (req, res) => {
    const { token } = req.body as { token: string };
    const ownerId = req.user ? req.user._id : req.customerId;
    await Device.deleteOne({ token, ownerId });
    res.json({ ok: true });
  }),
);
