import { Router, type Router as ExpressRouter } from "express";
import { appConfig } from "../lib/appVersion.js";

/** Public: what the native apps check at start (which builds must or should update). */
export const appConfigRouter: ExpressRouter = Router();

appConfigRouter.get("/", (_req, res) => {
  res.json(appConfig());
});
