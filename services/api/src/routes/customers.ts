import { Router, type Router as ExpressRouter } from "express";
import { resolveRequester } from "../middleware/requester.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { deleteCustomer, exportCustomerData } from "../lib/customerData.js";

/** What a signed-in customer does with their own data. */
export const customersRouter: ExpressRouter = Router();

customersRouter.use(resolveRequester, (req, res, next) => {
  if (!req.customerId) return res.status(403).json({ error: "customers_only" });
  next();
});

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
