import { Router, type Router as ExpressRouter } from "express";
import type {
  CreateLabelRequest,
  CreateQuickReplyRequest,
  LabelResponse,
  ListLabelsResponse,
  ListQuickRepliesResponse,
  QuickReplyResponse,
  UpdateLabelRequest,
  UpdateQuickReplyRequest,
} from "@messages/shared-types";
import { isStaff, resolveRequester } from "../middleware/requester.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import {
  accountFilterQuerySchema,
  createLabelSchema,
  createQuickReplySchema,
  updateLabelSchema,
  updateQuickReplySchema,
} from "../lib/schemas.js";
import {
  createLabel,
  createQuickReply,
  deleteLabel,
  deleteQuickReply,
  listLabels,
  listQuickReplies,
  updateLabel,
  updateQuickReply,
} from "../lib/teamTools.js";

/** An account team's labels and quick replies. Customers never reach them. */
function teamRouter(): ExpressRouter {
  const router = Router();
  router.use(resolveRequester, (req, res, next) => {
    if (!isStaff(req)) return res.status(403).json({ error: "staff_only" });
    next();
  });
  return router;
}

export const labelsRouter = teamRouter();

labelsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { accountId } = accountFilterQuerySchema.parse(req.query);
    const body: ListLabelsResponse = { labels: await listLabels(req, accountId) };
    res.json(body);
  }),
);

labelsRouter.post(
  "/",
  validateBody(createLabelSchema),
  asyncHandler(async (req, res) => {
    const body: LabelResponse = { label: await createLabel(req, req.body as CreateLabelRequest) };
    res.status(201).json(body);
  }),
);

labelsRouter.patch(
  "/:id",
  validateBody(updateLabelSchema),
  asyncHandler(async (req, res) => {
    const body: LabelResponse = { label: await updateLabel(req, req.params.id!, req.body as UpdateLabelRequest) };
    res.json(body);
  }),
);

labelsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await deleteLabel(req, req.params.id!);
    res.status(204).end();
  }),
);

export const quickRepliesRouter = teamRouter();

quickRepliesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { accountId } = accountFilterQuerySchema.parse(req.query);
    const body: ListQuickRepliesResponse = { quickReplies: await listQuickReplies(req, accountId) };
    res.json(body);
  }),
);

quickRepliesRouter.post(
  "/",
  validateBody(createQuickReplySchema),
  asyncHandler(async (req, res) => {
    const body: QuickReplyResponse = {
      quickReply: await createQuickReply(req, req.body as CreateQuickReplyRequest),
    };
    res.status(201).json(body);
  }),
);

quickRepliesRouter.patch(
  "/:id",
  validateBody(updateQuickReplySchema),
  asyncHandler(async (req, res) => {
    const body: QuickReplyResponse = {
      quickReply: await updateQuickReply(req, req.params.id!, req.body as UpdateQuickReplyRequest),
    };
    res.json(body);
  }),
);

quickRepliesRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await deleteQuickReply(req, req.params.id!);
    res.status(204).end();
  }),
);
