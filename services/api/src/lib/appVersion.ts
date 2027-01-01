import type { NextFunction, Request, Response } from "express";
import type {
  AndroidAppConfig,
  AppConfigResponse,
  AppOutdatedResponse,
  IosAppConfig,
} from "@messages/shared-types";
import { env } from "../env.js";

/** What the Android app sends on every call (apps/android `Api.USER_AGENT`): `Mensaju-Android/<versionName> (<versionCode>)`. */
const ANDROID_USER_AGENT = /^Mensaju-Android\/\S+ \((\d+)\)/;
/** What the iOS app sends (apps/ios `AppInfo.userAgent`): `Mensaju-iOS/<version> (<build>)`. */
const IOS_USER_AGENT = /^Mensaju-iOS\/\S+ \((\d+)\)/;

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

/** The build number of the iOS app calling, or null for anything else. */
export function iosBuild(userAgent: string | undefined): number | null {
  const match = userAgent ? IOS_USER_AGENT.exec(userAgent) : null;
  return match ? Number(match[1]) : null;
}

export function iosAppConfig(source: typeof env = env): IosAppConfig {
  return {
    minBuild: source.iosMinBuild,
    latestBuild: Math.max(source.iosLatestBuild, source.iosMinBuild),
    updateUrl: source.iosUpdateUrl,
  };
}

export function appConfig(): AppConfigResponse {
  return { android: androidAppConfig(), ios: iosAppConfig() };
}

/**
 * Answers `426 app_outdated` to Android builds below `ANDROID_MIN_VERSION_CODE` and iOS builds below
 * `IOS_MIN_BUILD`, before any route runs, so a build the API can no longer serve asks its user to update instead of failing in odd ways.
 * Only `/app-config` and `/health`, mounted before this, still answer them.
 */
export function rejectOutdatedApps(config: () => AppConfigResponse = appConfig) {
  return (req: Request, res: Response, next: NextFunction) => {
    const userAgent = req.get("user-agent");
    const version = androidVersionCode(userAgent);
    const build = iosBuild(userAgent);
    let body: AppOutdatedResponse | undefined;
    if (version !== null) {
      const { minVersionCode, updateUrl } = config().android;
      if (version < minVersionCode) body = { error: "app_outdated", minVersionCode, updateUrl };
    } else if (build !== null) {
      const { minBuild, updateUrl } = config().ios;
      if (build < minBuild) body = { error: "app_outdated", minBuild, updateUrl };
    }
    if (!body) return next();
    res.status(426).json(body);
  };
}
