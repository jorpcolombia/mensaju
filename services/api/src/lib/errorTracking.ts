import * as Sentry from "@sentry/node";
import { env } from "../env.js";

// Optional error tracking with Sentry: on only when SENTRY_DSN is set, and then it receives what
// the logs call an error that nobody answered (the 500s of the API, jobs that failed, the process
// handlers). Without it every function here does nothing.

let enabled = false;

export function initErrorTracking(): void {
  if (!env.sentryDsn || enabled) return;
  Sentry.init({
    dsn: env.sentryDsn,
    environment: env.railwayEnvironment ?? process.env.NODE_ENV ?? "development",
    // Errors only: no performance tracing.
    tracesSampleRate: 0,
  });
  enabled = true;
}

/** Sends an error with what is known about where it happened. */
export function captureError(err: unknown, context: Record<string, unknown> = {}): void {
  if (!enabled) return;
  Sentry.withScope((scope) => {
    for (const [key, value] of Object.entries(context)) scope.setExtra(key, value);
    Sentry.captureException(err);
  });
}

/** Waits a little for what is still being sent, before the process exits. */
export async function flushErrors(timeoutMs = 2000): Promise<void> {
  if (enabled) await Sentry.flush(timeoutMs);
}
