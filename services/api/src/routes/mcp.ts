import { Router, type NextFunction, type Request, type Response, type Router as ExpressRouter } from "express";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { looksLikeApiToken } from "../lib/apiTokens.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { mcpFailedAuthRateLimit, mcpRateLimit } from "../lib/httpRateLimit.js";
import { createMcpServer } from "../lib/mcp.js";
import { bearerToken, resolveRequester } from "../middleware/requester.js";
import { logger } from "../lib/logger.js";

export const mcpRouter: ExpressRouter = Router();

/** Only API tokens: each belongs to one account, so the tools never have to ask which. */
function requireApiToken(req: Request, res: Response, next: NextFunction) {
  res.setHeader("WWW-Authenticate", "Bearer");
  const token = bearerToken(req);
  if (!token) return res.status(401).json({ error: "unauthenticated" });
  if (!looksLikeApiToken(token)) return res.status(401).json({ error: "invalid_api_token" });
  return resolveRequester(req, res, (err?: unknown) => {
    res.removeHeader("WWW-Authenticate");
    next(err);
  });
}

const logError = (err: Error) => logger.error({ err }, "MCP transport error");

// Stateless: every request builds its own server, with the tools its token allows. Nothing is
// shared between tokens, and revoking one takes effect on its next call.
const handler = toNodeHandler(
  createMcpHandler(({ authInfo }) => createMcpServer(authInfo!.extra!.req as Request), { onerror: logError }),
  { onerror: logError },
);

mcpRouter.use(
  mcpFailedAuthRateLimit,
  requireApiToken,
  mcpRateLimit,
  asyncHandler(async (req, res) => {
    const token = req.apiToken!;
    const auth = {
      // Never the secret: nothing after this point needs it.
      token: token.prefix,
      clientId: String(token._id),
      scopes: [...token.scopes],
      extra: { req },
    };
    await handler(Object.assign(req, { auth }), res, req.body);
  }),
);
