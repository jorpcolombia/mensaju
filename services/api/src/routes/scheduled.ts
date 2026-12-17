import { Router, type Router as ExpressRouter } from "express";
import type {
  ListScheduledMessagesResponse,
  ScheduledMessageResponse,
  ScheduleMessageRequest,
} from "@messages/shared-types";
import { resolveRequester } from "../middleware/requester.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import { scheduleMessageSchema } from "../lib/schemas.js";
import { cancelScheduled, listScheduled, scheduleMessage } from "../lib/scheduled.js";

/** Messages the team leaves to go out later. Mounted at `/`: it owns two paths. */
export const scheduledRouter: ExpressRouter = Router();

scheduledRouter.post(
  "/conversations/:id/scheduled",
  resolveRequester,
  validateBody(scheduleMessageSchema),
  asyncHandler(async (req, res) => {
    const { text, sendAt } = req.body as ScheduleMessageRequest;
    const body: ScheduledMessageResponse = {
      scheduled: await scheduleMessage(req, req.params.id!, { text, sendAt: new Date(sendAt) }),
    };
    res.status(201).json(body);
  }),
);

scheduledRouter.get(
  "/conversations/:id/scheduled",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const body: ListScheduledMessagesResponse = { scheduled: await listScheduled(req, req.params.id!) };
    res.json(body);
  }),
);

scheduledRouter.delete(
  "/scheduled/:id",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const body: ScheduledMessageResponse = { scheduled: await cancelScheduled(req, req.params.id!) };
    res.json(body);
  }),
);
