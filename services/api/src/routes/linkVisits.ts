import { Router, type Router as ExpressRouter } from "express";
import { asyncHandler } from "../lib/asyncHandler.js";
import { listLinkVisits } from "../lib/linkVisits.js";
import { listLinkVisitsQuerySchema } from "../lib/schemas.js";
import { resolveRequester } from "../middleware/requester.js";

/** Who opened a conversation from an account's link, with its message and UTMs. Staff and tokens. */
export const linkVisitsRouter: ExpressRouter = Router();

linkVisitsRouter.use(resolveRequester);

linkVisitsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(await listLinkVisits(req, listLinkVisitsQuerySchema.parse(req.query)));
  }),
);
