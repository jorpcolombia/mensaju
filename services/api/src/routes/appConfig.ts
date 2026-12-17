import { Router, type Router as ExpressRouter } from "express";
import type { AppConfigResponse } from "@messages/shared-types";
import { androidAppConfig } from "../lib/appVersion.js";

/** Public: what the native apps check at start (which builds must or should update). */
export const appConfigRouter: ExpressRouter = Router();

appConfigRouter.get("/", (_req, res) => {
  const body: AppConfigResponse = { android: androidAppConfig() };
  res.json(body);
});
