const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api";

/** One problem of a request the API's validation refused (`invalid_request`): `message` is often a code. */
export interface ApiIssue {
  path: (string | number)[];
  message: string;
  code?: string;
}

/**
 * A response of the API that was not 2xx. `message` keeps the shape `API <path> failed: <status> <body>`
 * that older code read; read `status`, `code`, `issues` and `details` instead.
 */
export class ApiError extends Error {
  readonly status: number;
  /** The body's `error`, such as `rate_limit_exceeded`; empty when the body was not the API's JSON. */
  readonly code: string;
  readonly issues?: ApiIssue[];
  /** The other fields of the body, beside `error` and `issues` (e.g. `waiting`). */
  readonly details?: Record<string, unknown>;

  constructor(path: string, status: number, body: string) {
    super(`API ${path} failed: ${status} ${body}`);
    this.name = "ApiError";
    this.status = status;
    let parsed: unknown;
    try {
      parsed = JSON.parse(body);
    } catch {
      parsed = null;
    }
    const { error, issues, ...details } =
      parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : ({} as Record<string, unknown>);
    this.code = typeof error === "string" ? error : "";
    if (Array.isArray(issues)) this.issues = issues as ApiIssue[];
    if (Object.keys(details).length) this.details = details;
  }
}

export const isApiError = (err: unknown, status?: number): err is ApiError =>
  err instanceof ApiError && (status === undefined || err.status === status);

export async function apiFetch<T>(
  path: string,
  token: string | null,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  if (!res.ok) {
    throw new ApiError(path, res.status, await res.text());
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export { API_BASE_URL };
