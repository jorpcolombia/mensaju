import { Router, type Router as ExpressRouter } from "express";
import type { SalesContactRequest } from "@messages/shared-types";
import { asyncHandler } from "../lib/asyncHandler.js";
import { sendSalesContactEmail } from "../lib/email.js";
import { HttpError } from "../lib/httpError.js";
import { salesContactRateLimit } from "../lib/httpRateLimit.js";
import { salesContactSchema } from "../lib/schemas.js";
import { validateBody } from "../lib/validate.js";
import { adminRecipients } from "../lib/verification.js";
import { logger } from "../lib/logger.js";

export const contactRouter: ExpressRouter = Router();

/**
 * Public: a company asks for a paid plan. Sent before answering, not through the queue: the email is
 * the only record of the request, so the company has to know when it did not go out.
 */
contactRouter.post(
  "/sales",
  salesContactRateLimit,
  validateBody(salesContactSchema),
  asyncHandler(async (req, res) => {
    const contact = req.body as SalesContactRequest;
    const recipients = await adminRecipients();
    const results = await Promise.allSettled(recipients.map((recipient) => sendSalesContactEmail({ ...contact, ...recipient })));
    for (const result of results) {
      if (result.status === "rejected") logger.error({ err: result.reason }, "sales contact email not sent");
    }
    if (!results.some((result) => result.status === "fulfilled")) {
      if (!recipients.length) logger.error("sales contact: nobody to notify (set ADMIN_NOTIFY_EMAILS)");
      throw new HttpError(502, "contact_not_sent");
    }
    res.status(202).json({ ok: true });
  }),
);
