import express from "express";
import nextImport from "next";
import { fileURLToPath } from "node:url";
import { connectDb } from "@messages/db";
import { createApp } from "./app.js";
import { env } from "./env.js";
import { jobHandlers } from "./lib/jobHandlers.js";
import { startWorker } from "./lib/jobs.js";
import { fixDnsServers } from "./lib/dnsServers.js";
import { isHealthy, shutDown } from "./lib/lifecycle.js";
import { setPushTransport } from "./lib/push.js";
import { createPushTransport } from "./lib/pushTransports.js";

// next ships CJS typings; under NodeNext the default import is the module namespace.
const next = nextImport as unknown as typeof nextImport.default;

const dev = process.env.NODE_ENV !== "production";
// The Next.js app (org console, customer app at /c, admin panel at /admin) lives in
// apps/web and is served by this same process, so one service deploys everything.
const webDir = fileURLToPath(new URL("../../../apps/web", import.meta.url));

/** Less than Railway waits before it kills the process (`drainingSeconds` in railway.json). */
const SHUTDOWN_TIMEOUT_MS = 25_000;

async function main() {
  fixDnsServers();
  await connectDb(env.mongoUri, env.mongoDbName);

  setPushTransport(createPushTransport());

  const web = next({ dev, dir: webDir });
  const handleWeb = web.getRequestHandler();
  await web.prepare();

  const server = express();
  server.get("/health", async (_req, res) => {
    const ok = await isHealthy();
    res.status(ok ? 200 : 503).json({ ok });
  });
  // REST API under /api (also used by the mobile apps); everything else is the web app.
  server.use("/api", createApp());
  server.all("*", (req, res) => handleWeb(req, res));

  const listening = server.listen(env.port, () => {
    console.log(`Server (web + API) listening on :${env.port}`);
  });
  const stopWorker = startWorker(jobHandlers);

  // A deploy replaces this process: it gets this signal once the new one is receiving the requests.
  const onSignal = (signal: string) => {
    console.log(`${signal}: finishing what is at hand`);
    setTimeout(() => {
      console.error("Shutdown took too long");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS).unref();
    shutDown(listening, stopWorker).then(
      () => process.exit(0),
      (err) => {
        console.error("Shutdown failed", err);
        process.exit(1);
      },
    );
  };
  process.once("SIGTERM", onSignal);
  process.once("SIGINT", onSignal);
}

main().catch((err) => {
  console.error("Failed to start server", err);
  process.exit(1);
});
