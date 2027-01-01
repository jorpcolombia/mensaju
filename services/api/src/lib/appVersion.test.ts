import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import type { AppConfigResponse } from "@messages/shared-types";
import { env } from "../env.js";
import {
  androidAppConfig,
  androidVersionCode,
  iosAppConfig,
  iosBuild,
  rejectOutdatedApps,
} from "./appVersion.js";

describe("androidVersionCode", () => {
  it("reads the versionCode the Android app sends", () => {
    expect(androidVersionCode("Mensaju-Android/0.1.0 (1)")).toBe(1);
    expect(androidVersionCode("Mensaju-Android/1.4.2-beta (37) okhttp/5")).toBe(37);
  });

  it("is null for everyone else", () => {
    expect(androidVersionCode(undefined)).toBeNull();
    expect(androidVersionCode("Mozilla/5.0 (Linux; Android 15)")).toBeNull();
    expect(androidVersionCode("curl/8.0")).toBeNull();
    expect(androidVersionCode("Mensaju-Android/0.1.0")).toBeNull();
  });
});

describe("iosBuild", () => {
  it("reads the build number the iOS app sends, and nothing else", () => {
    expect(iosBuild("Mensaju-iOS/0.1.0 (1)")).toBe(1);
    expect(iosBuild("Mensaju-iOS/1.4.2 (37)")).toBe(37);
    expect(iosBuild("Mensaju-Android/0.1.0 (1)")).toBeNull();
    expect(iosBuild("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBeNull();
    expect(iosBuild(undefined)).toBeNull();
    expect(androidVersionCode("Mensaju-iOS/0.1.0 (1)")).toBeNull();
  });
});

describe("iosAppConfig", () => {
  it("never recommends below the minimum", () => {
    const config = iosAppConfig({ ...env, iosMinBuild: 5, iosLatestBuild: 3 });
    expect(config).toMatchObject({ minBuild: 5, latestBuild: 5 });
  });
});

describe("androidAppConfig", () => {
  it("never recommends below the minimum", () => {
    const config = androidAppConfig({
      ...env,
      androidMinVersionCode: 5,
      androidLatestVersionCode: 3,
    });
    expect(config).toMatchObject({ minVersionCode: 5, latestVersionCode: 5 });
  });
});

describe("rejectOutdatedApps", () => {
  const config: AppConfigResponse = {
    android: { minVersionCode: 3, latestVersionCode: 4, updateUrl: "https://example.test/app" },
    ios: { minBuild: 7, latestBuild: 8, updateUrl: "https://example.test/ios" },
  };
  const app = express();
  app.use(rejectOutdatedApps(() => config));
  app.get("/ping", (_req, res) => res.json({ ok: true }));
  const ping = (userAgent?: string) => {
    const call = request(app).get("/ping");
    return userAgent ? call.set("User-Agent", userAgent) : call;
  };

  it("answers 426 app_outdated to builds below the minimum", async () => {
    const res = await ping("Mensaju-Android/0.1.0 (2)");
    expect(res.status).toBe(426);
    expect(res.body).toEqual({
      error: "app_outdated",
      minVersionCode: 3,
      updateUrl: "https://example.test/app",
    });
  });

  it("holds iOS builds to their own minimum", async () => {
    const res = await ping("Mensaju-iOS/0.1.0 (6)");
    expect(res.status).toBe(426);
    expect(res.body).toEqual({
      error: "app_outdated",
      minBuild: 7,
      updateUrl: "https://example.test/ios",
    });
    expect((await ping("Mensaju-iOS/0.2.0 (7)")).status).toBe(200);
  });

  it("lets through builds at or above it, and every other client", async () => {
    expect((await ping("Mensaju-Android/0.2.0 (3)")).status).toBe(200);
    expect((await ping("Mensaju-Android/0.3.0 (4)")).status).toBe(200);
    expect((await ping("Mozilla/5.0")).status).toBe(200);
    expect((await ping()).status).toBe(200);
  });
});
