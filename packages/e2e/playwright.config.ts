import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { env } from "./env.js";

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./global-setup.ts",
  // One test user and one database: run in order.
  workers: 1,
  // The first visit to each page compiles it.
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: "list",
  use: {
    baseURL: env.baseUrl,
    // The installed Chrome, so there is no browser to download.
    channel: "chrome",
    // A microphone that hums, allowed without asking.
    launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
    locale: "es-CO",
    // The test user keeps the language of their last visit, which may not be this one.
    storageState: {
      cookies: [
        {
          name: "lang",
          value: "es",
          domain: new URL(env.baseUrl).hostname,
          path: "/",
          expires: -1,
          httpOnly: false,
          secure: false,
          sameSite: "Lax",
        },
      ],
      origins: [],
    },
    screenshot: "only-on-failure",
  },
  webServer: {
    // Not "dev": "tsx watch" reads its input, and on Windows that blocks the MCP library from loading.
    command: "pnpm --filter @messages/api exec tsx src/server.ts",
    cwd: fileURLToPath(new URL("../..", import.meta.url)),
    url: `${env.baseUrl}/health`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
