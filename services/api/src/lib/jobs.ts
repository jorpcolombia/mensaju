import { Queue, Worker, type JobsOptions } from "bullmq";
import type { IdentifierType, Language, WebhookPayload } from "@messages/shared-types";
import { env } from "../env.js";
import type {
  sendNameReviewDecisionEmail,
  sendNameReviewRequestEmail,
  sendReportEmail,
  sendVerificationDecisionEmail,
  sendVerificationRequestEmail,
} from "./email.js";
import { captureError } from "./errorTracking.js";
import { logger } from "./logger.js";
import type { NameDecisionNotice, NameReviewNotice } from "./nameReview.js";
import type { PushPayload } from "./push.js";
import { redis } from "./redis.js";
import type { DecisionNotice, RequestNotice } from "./verification.js";

/** Work that goes on after the request was answered, with the data each kind needs. */
export interface Jobs {
  /** Finds the devices to notify of a message, and leaves a `push` for each. */
  messageNotification: { messageId: string };
  push: { deviceId: string; payload: PushPayload };
  customerOutreach: { type: IdentifierType; value: string; senderName: string; language?: Language };
  verificationRequest: RequestNotice;
  verificationRequestEmail: Parameters<typeof sendVerificationRequestEmail>[0];
  verificationDecision: DecisionNotice;
  verificationDecisionEmail: Parameters<typeof sendVerificationDecisionEmail>[0];
  /** Tells the platform admins that a name waits for them, one `nameReviewRequestEmail` each. */
  nameReviewRequest: NameReviewNotice;
  nameReviewRequestEmail: Parameters<typeof sendNameReviewRequestEmail>[0];
  /** Tells the owners what was decided about the name they asked for. */
  nameReviewDecision: NameDecisionNotice;
  nameReviewDecisionEmail: Parameters<typeof sendNameReviewDecisionEmail>[0];
  /** Tells the platform admins about a new report, one `reportEmail` each. */
  reportNotice: { reportId: string };
  reportEmail: Parameters<typeof sendReportEmail>[0];
  webhookDelivery: { webhookId: string; payload: WebhookPayload };
  /** Reads the page the message links to and adds its card. */
  linkPreview: { messageId: string };
  /** Writes out what is said in the message's voice note. */
  transcription: { messageId: string };
  /** Answers a customer's message with the account's greeting or away message. */
  autoReply: { messageId: string };
  /** Removes a disappearing message whose time came. */
  expireMessage: { messageId: string };
  /** Removes the file of a view-once message after it was opened. */
  purgeViewOnce: { messageId: string };
  /** Sends a scheduled message when its time comes. */
  scheduledSend: { scheduledId: string };
  /** Removes a conversation of a customer who deleted their data: files, messages and the thread. */
  deleteConversationData: { conversationId: string };
}
export type JobName = keyof Jobs;
export type JobHandlers = { [K in JobName]: (data: Jobs[K]) => Promise<void> };
export type NewJob = {
  [K in JobName]: {
    name: K;
    data: Jobs[K];
    /** Adding the same id twice does the work once. */
    id?: string;
    /** Milliseconds to wait before doing it. */
    delay?: number;
  };
}[JobName];

/**
 * Webhooks go to servers of the accounts, which may be down for a while: they are tried for longer
 * than our own work, waiting 1, 2, 4… up to 256 minutes, about 8 and a half hours in all.
 */
const RETRIES: Partial<Record<JobName, Pick<JobsOptions, "attempts" | "backoff">>> = {
  webhookDelivery: { attempts: 10, backoff: { type: "exponential", delay: 60_000 } },
};

const QUEUE = "jobs";
// Environments may share a Redis server, and must not take each other's work.
const PREFIX = `mensaju:${env.mongoDbName ?? "default"}`;
const CONCURRENCY = 20;

const OPTIONS: JobsOptions = {
  // Waits 2, 4, 8 and 16 seconds between tries.
  attempts: 5,
  backoff: { type: "exponential", delay: 2000 },
  // Kept a little so that a repeated id is recognised, and the failed ones so they can be looked into.
  removeOnComplete: { age: 10 * 60 },
  removeOnFail: { age: 24 * 60 * 60, count: 1000 },
};

let queue: Queue | undefined;

/**
 * Leaves work to be done in the background. It is in Redis before this returns, so it survives a
 * restart, and is tried again when it fails. Never throws: what caused it is already done.
 */
export async function enqueue(...jobs: NewJob[]): Promise<void> {
  try {
    await enqueueOrThrow(...jobs);
  } catch (err) {
    logger.error({ err, jobs: jobs.map((job) => job.name) }, "jobs could not be queued");
    captureError(err, { jobs: jobs.map((job) => job.name) });
  }
}

/**
 * The same, but throws when the work could not be queued: for a request that must fail rather than
 * leave it undone, and for a job that fans out, which is then tried again.
 */
export async function enqueueOrThrow(...jobs: NewJob[]): Promise<void> {
  if (!jobs.length) return;
  queue ??= new Queue(QUEUE, { connection: redis, prefix: PREFIX, defaultJobOptions: OPTIONS });
  await queue.addBulk(
    jobs.map(({ name, data, id, delay }) => ({ name, data, opts: { ...RETRIES[name], jobId: id, delay } })),
  );
}

/** Starts doing the queued work in this process. The returned function finishes what is at hand and stops. */
export function startWorker(handlers: JobHandlers): () => Promise<void> {
  const connection = redis.duplicate({ maxRetriesPerRequest: null });
  const worker = new Worker(
    QUEUE,
    async (job) => {
      const handler = handlers[job.name as JobName] as ((data: unknown) => Promise<void>) | undefined;
      if (!handler) throw new Error(`Unknown job: ${job.name}`);
      await handler(job.data);
    },
    { connection, prefix: PREFIX, concurrency: CONCURRENCY },
  );
  worker.on("failed", (job, err) => {
    const fields = { job: job?.name, jobId: job?.id, attempt: job?.attemptsMade, attempts: job?.opts.attempts };
    const last = !job || job.attemptsMade >= (job.opts.attempts ?? 1);
    logger[last ? "error" : "warn"]({ err, ...fields }, last ? "job failed for good" : "job failed, will be tried again");
    // Only the last try, and not the webhooks: those fail when an account's server does.
    if (last && job?.name !== "webhookDelivery") captureError(err, fields);
  });
  worker.on("error", (err) => {
    logger.error({ err }, "job worker error");
    captureError(err, { kind: "worker" });
  });
  return async () => {
    await worker.close();
    connection.disconnect();
  };
}
