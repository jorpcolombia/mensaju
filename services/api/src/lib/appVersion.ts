import type { NextFunction, Request, Response } from "express";
import type { AndroidAppConfig, AppOutdatedResponse } from "@messages/shared-types";
import { env } from "../env.js";

/** What the Android app sends on every call (apps/android `Api.USER_AGENT`): `Mensaju-Android/<versionName> (<versionCode>)`. */
const ANDROID_USER_AGENT = /^Mensaju-Android\/\S+ \((\d+)\)/;

/** The versionCode of the Android build calling, or null for anything else (web, servers, other apps). */
export function androidVersionCode(userAgent: string | undefined): number | null {
  const match = userAgent ? ANDROID_USER_AGENT.exec(userAgent) : null;
  return match ? Number(match[1]) : null;
}

export function androidAppConfig(source: typeof env = env): AndroidAppConfig {
  return {
    minVersionCode: source.androidMinVersionCode,
    latestVersionCode: Math.max(source.androidLatestVersionCode, source.androidMinVersionCode),
    updateUrl: source.androidUpdateUrl,
  };
}

/**
 * Answers `426 app_outdated` to Android builds below `ANDROID_MIN_VERSION_CODE`, before any route runs,
 * so a build the API can no longer serve asks its user to update instead of failing in odd ways.
 * Only `/app-config` and `/health`, mounted before this, still answer them.
 */
export function rejectOutdatedApps(config: () => AndroidAppConfig = () => androidAppConfig()) {
  return (req: Request, res: Response, next: NextFunction) => {
    const version = androidVersionCode(req.get("user-agent"));
    if (version === null) return next();
    const { minVersionCode, updateUrl } = config();
    if (version >= minVersionCode) return next();
    const body: AppOutdatedResponse = { error: "app_outdated", minVersionCode, updateUrl };
    res.status(426).json(body);
  };
}
