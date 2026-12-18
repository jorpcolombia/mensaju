import { Router, type Router as ExpressRouter } from "express";
import { resolveRequester } from "../middleware/requester.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { deleteCustomer, exportCustomerData } from "../lib/customerData.js";
import { Customer } from "@messages/db";
import type { ChangePhoneRequest, CustomerPhoneResponse, CustomerPrivacy } from "@messages/shared-types";
import { changePhoneSchema, customerPrivacySchema } from "../lib/schemas.js";
import { changeCustomerPhone, phoneOfCustomer } from "../lib/customerClerk.js";
import { provenPhone } from "../lib/phoneProof.js";
import { validateBody } from "../lib/validate.js";

/** What a signed-in customer does with their own data. */
export const customersRouter: ExpressRouter = Router();

customersRouter.use(resolveRequester, (req, res, next) => {
  if (!req.customerId) return res.status(403).json({ error: "customers_only" });
  next();
});

async function privacyOf(customerId: string): Promise<CustomerPrivacy> {
  const customer = await Customer.findById(customerId).select("hideLastSeen hideReadReceipts");
  return { showLastSeen: !customer?.hideLastSeen, sendReadReceipts: !customer?.hideReadReceipts };
}

/** What they let the teams that write to them know. */
customersRouter.get(
  "/me/privacy",
  asyncHandler(async (req, res) => {
    res.json(await privacyOf(req.customerId!));
  }),
);

customersRouter.put(
  "/me/privacy",
  validateBody(customerPrivacySchema),
  asyncHandler(async (req, res) => {
    const { showLastSeen, sendReadReceipts } = req.body as Partial<CustomerPrivacy>;
    const set: Record<string, boolean> = {};
    if (showLastSeen !== undefined) set.hideLastSeen = !showLastSeen;
    if (sendReadReceipts !== undefined) set.hideReadReceipts = !sendReadReceipts;
    await Customer.updateOne({ _id: req.customerId }, { $set: set });
    res.json(await privacyOf(req.customerId!));
  }),
);

/** The number they are reached at and sign in with. */
customersRouter.get(
  "/me/phone",
  asyncHandler(async (req, res) => {
    const body: CustomerPhoneResponse = { phone: await phoneOfCustomer(req.customerId!) };
    res.json(body);
  }),
);

/** Moves them to a new number, once they prove it; the old one stops leading to them. */
customersRouter.post(
  "/me/phone",
  validateBody(changePhoneSchema),
  asyncHandler(async (req, res) => {
    const phone = await provenPhone(req.body as ChangePhoneRequest);
    const customer = await Customer.findById(req.customerId);
    if (!customer) return res.status(404).json({ error: "not_found" });
    await changeCustomerPhone(customer, phone);
    const body: CustomerPhoneResponse = { phone };
    res.json(body);
  }),
);

/** Everything Mensaju keeps about them, as a JSON file. */
customersRouter.get(
  "/me/export",
  asyncHandler(async (req, res) => {
    const data = await exportCustomerData(req.customerId!);
    const day = data.exportedAt.slice(0, 10);
    res.setHeader("Content-Disposition", `attachment; filename="mensaju-${day}.json"`);
    res.setHeader("Cache-Control", "no-store");
    res.json(data);
  }),
);

/** Deletes the customer and their conversations. Their sessions stop working at once. */
customersRouter.delete(
  "/me",
  asyncHandler(async (req, res) => {
    await deleteCustomer(req.customerId!);
    res.status(204).end();
  }),
);
