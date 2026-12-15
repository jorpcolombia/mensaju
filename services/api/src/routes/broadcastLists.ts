import { Router, type Router as ExpressRouter } from "express";
import type {
  BroadcastListResponse,
  CreateBroadcastListRequest,
  ListBroadcastListsResponse,
  SendBroadcastRequest,
  SendBroadcastResponse,
  UpdateBroadcastListRequest,
} from "@messages/shared-types";
import { requireOrgSession } from "../middleware/auth.js";
import { loadUser } from "../middleware/userContext.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import {
  createBroadcastListSchema,
  listBroadcastListsQuerySchema,
  sendBroadcastSchema,
  updateBroadcastListSchema,
} from "../lib/schemas.js";
import {
  createBroadcastList,
  deleteBroadcastList,
  getBroadcastList,
  listBroadcastLists,
  sendBroadcast,
  updateBroadcastList,
} from "../lib/broadcasts.js";

/** Broadcast lists of the accounts where the signed-in user may send. Not open to API tokens. */
export const broadcastListsRouter: ExpressRouter = Router();

broadcastListsRouter.use(requireOrgSession(), loadUser);

broadcastListsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { accountId } = listBroadcastListsQuerySchema.parse(req.query);
    const body: ListBroadcastListsResponse = { lists: await listBroadcastLists(req, accountId) };
    res.json(body);
  }),
);

broadcastListsRouter.post(
  "/",
  validateBody(createBroadcastListSchema),
  asyncHandler(async (req, res) => {
    const body: BroadcastListResponse = {
      list: await createBroadcastList(req, req.body as CreateBroadcastListRequest),
    };
    res.status(201).json(body);
  }),
);

broadcastListsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json(await getBroadcastList(req, req.params.id!));
  }),
);

broadcastListsRouter.patch(
  "/:id",
  validateBody(updateBroadcastListSchema),
  asyncHandler(async (req, res) => {
    const body: BroadcastListResponse = {
      list: await updateBroadcastList(req, req.params.id!, req.body as UpdateBroadcastListRequest),
    };
    res.json(body);
  }),
);

broadcastListsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await deleteBroadcastList(req, req.params.id!);
    res.status(204).end();
  }),
);

broadcastListsRouter.post(
  "/:id/messages",
  validateBody(sendBroadcastSchema),
  asyncHandler(async (req, res) => {
    const body: SendBroadcastResponse = await sendBroadcast(
      req,
      req.params.id!,
      req.body as SendBroadcastRequest,
    );
    res.json(body);
  }),
);
