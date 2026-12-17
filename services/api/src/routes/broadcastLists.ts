import { Router, type Router as ExpressRouter } from "express";
import type {
  BroadcastListResponse,
  BroadcastMembersRequest,
  CreateBroadcastListRequest,
  PresignBroadcastAttachmentRequest,
  ListBroadcastListsResponse,
  MatchBroadcastMembersRequest,
  MatchBroadcastMembersResponse,
  SendBroadcastRequest,
  SendBroadcastResponse,
  UpdateBroadcastListRequest,
} from "@messages/shared-types";
import { isStaff, resolveRequester } from "../middleware/requester.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import {
  broadcastMembersSchema,
  createBroadcastListSchema,
  listBroadcastListsQuerySchema,
  matchBroadcastMembersSchema,
  presignBroadcastAttachmentSchema,
  sendBroadcastSchema,
  updateBroadcastListSchema,
} from "../lib/schemas.js";
import {
  addBroadcastMembers,
  createBroadcastList,
  deleteBroadcastList,
  getBroadcastList,
  listBroadcastLists,
  matchBroadcastMembers,
  presignBroadcastAttachment,
  removeBroadcastMembers,
  sendBroadcast,
  updateBroadcastList,
} from "../lib/broadcasts.js";

/**
 * Broadcast lists of the accounts where the requester may send (`messages:send`): signed-in staff,
 * or an API token for the lists of its own account. Customers have none.
 */
export const broadcastListsRouter: ExpressRouter = Router();

broadcastListsRouter.use(resolveRequester, (req, res, next) => {
  if (!isStaff(req)) return res.status(403).json({ error: "staff_only" });
  next();
});

broadcastListsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { accountId } = listBroadcastListsQuerySchema.parse(req.query);
    const body: ListBroadcastListsResponse = await listBroadcastLists(req, accountId);
    res.json(body);
  }),
);

broadcastListsRouter.post(
  "/",
  validateBody(createBroadcastListSchema),
  asyncHandler(async (req, res) => {
    const body: BroadcastListResponse = await createBroadcastList(req, req.body as CreateBroadcastListRequest);
    res.status(201).json(body);
  }),
);

/** Who of these people (by phone, email or ID) already has a conversation with the account. */
broadcastListsRouter.post(
  "/match",
  validateBody(matchBroadcastMembersSchema),
  asyncHandler(async (req, res) => {
    const body: MatchBroadcastMembersResponse = await matchBroadcastMembers(
      req,
      req.body as MatchBroadcastMembersRequest,
    );
    res.json(body);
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

/** Adds people to the list, by conversation or by phone, email or ID, keeping who was already in it. */
broadcastListsRouter.post(
  "/:id/members",
  validateBody(broadcastMembersSchema),
  asyncHandler(async (req, res) => {
    const body: BroadcastListResponse = await addBroadcastMembers(
      req,
      req.params.id!,
      req.body as BroadcastMembersRequest,
    );
    res.json(body);
  }),
);

/** Takes people out of the list; a POST because many clients can't send a body with DELETE. */
broadcastListsRouter.post(
  "/:id/members/remove",
  validateBody(broadcastMembersSchema),
  asyncHandler(async (req, res) => {
    const body: BroadcastListResponse = await removeBroadcastMembers(
      req,
      req.params.id!,
      req.body as BroadcastMembersRequest,
    );
    res.json(body);
  }),
);

/** Takes one person out of the list. */
broadcastListsRouter.delete(
  "/:id/members/:conversationId",
  asyncHandler(async (req, res) => {
    const body: BroadcastListResponse = await removeBroadcastMembers(req, req.params.id!, {
      conversationIds: [req.params.conversationId!],
    });
    res.json(body);
  }),
);

broadcastListsRouter.post(
  "/:id/messages",
  validateBody(sendBroadcastSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as SendBroadcastRequest;
    // Files of a list are uploaded to storage directly, which the public API never shows.
    if (req.apiToken && input.attachments?.length) {
      return res.status(400).json({ error: "broadcast_files_not_supported" });
    }
    const body: SendBroadcastResponse = await sendBroadcast(req, req.params.id!, input);
    res.json(body);
  }),
);

/** Where to upload a file for a message to the whole list; each member later gets a copy. */
broadcastListsRouter.post(
  "/:id/attachments/presign",
  validateBody(presignBroadcastAttachmentSchema),
  asyncHandler(async (req, res) => {
    if (req.apiToken) return res.status(404).json({ error: "not_found" });
    res.json(await presignBroadcastAttachment(req, req.params.id!, req.body as PresignBroadcastAttachmentRequest));
  }),
);
