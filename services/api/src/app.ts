import express, { type Express } from "express";
import helmet from "helmet";
import cors from "cors";
import { pinoHttp } from "pino-http";
import { env } from "./env.js";
import { authRouter } from "./routes/auth.js";
import { webhooksRouter } from "./routes/webhooks.js";
import { organizationsRouter } from "./routes/organizations.js";
import { customersRouter } from "./routes/customers.js";
import { usersRouter } from "./routes/users.js";
import { accountsRouter } from "./routes/accounts.js";
import { accountRouter } from "./routes/account.js";
import { filesRouter } from "./routes/files.js";
import { contactRouter } from "./routes/contact.js";
import { conversationsRouter } from "./routes/conversations.js";
import { messagesRouter } from "./routes/messages.js";
import { ablyRouter } from "./routes/ably.js";
import { attachmentsRouter } from "./routes/attachments.js";
import { devicesRouter } from "./routes/devices.js";
import { stickerImagesRouter, stickersRouter } from "./routes/stickers.js";
import { mcpRouter } from "./routes/mcp.js";
import { adminRouter } from "./routes/admin.js";
import { broadcastListsRouter } from "./routes/broadcastLists.js";
import { labelsRouter, quickRepliesRouter } from "./routes/teamTools.js";
import { scheduledRouter } from "./routes/scheduled.js";
import { notesRouter } from "./routes/notes.js";
import { linkVisitsRouter } from "./routes/linkVisits.js";
import { appConfigRouter } from "./routes/appConfig.js";
import { rejectOutdatedApps } from "./lib/appVersion.js";
import { errorHandler } from "./lib/errorHandler.js";
import { healthCheck } from "./lib/lifecycle.js";
import { logger } from "./lib/logger.js";
import { authRateLimit, generalRateLimit } from "./lib/httpRateLimit.js";

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.corsOrigins }));
  app.use(pinoHttp({ logger }));

  // Webhook routes need the raw body for signature verification, so they're
  // mounted before the global express.json() parser.
  app.use("/webhooks", webhooksRouter);

  // Before the general rate limit: pictures have their own.
  app.use("/stickers", stickerImagesRouter);

  app.use(express.json());
  // Before the general rate limit, which is per IP: hosted MCP clients share a few addresses.
  app.use("/mcp", mcpRouter);
  app.use(generalRateLimit);

  // The same check as /health at the root: MongoDB and Redis must answer.
  app.get("/health", healthCheck);

  // Before the version check: builds too old to be served still read it, to tell their user to update.
  app.use("/app-config", appConfigRouter);
  app.use(rejectOutdatedApps());

  app.use("/auth", authRateLimit, authRouter);
  app.use("/contact", contactRouter);
  app.use("/organizations", organizationsRouter);
  app.use("/users", usersRouter);
  app.use("/customers", customersRouter);
  app.use("/accounts", accountsRouter);
  app.use("/account", accountRouter);
  app.use("/conversations", conversationsRouter);
  app.use("/link-visits", linkVisitsRouter);
  app.use("/broadcast-lists", broadcastListsRouter);
  app.use("/labels", labelsRouter);
  app.use("/quick-replies", quickRepliesRouter);
  app.use("/", messagesRouter); // mounts /conversations/:id/messages, /messages, /messages/:id/status
  app.use("/", filesRouter); // mounts /conversations/:id/files
  app.use("/", scheduledRouter); // mounts /conversations/:id/scheduled, /scheduled/:id
  app.use("/", notesRouter); // mounts /conversations/:id/notes, /conversations/:id/team, /notes/:id
  app.use("/ably", ablyRouter);
  app.use("/attachments", attachmentsRouter);
  app.use("/stickers", stickersRouter);
  app.use("/devices", devicesRouter);
  app.use("/admin", adminRouter);

  app.use(errorHandler);

  return app;
}
