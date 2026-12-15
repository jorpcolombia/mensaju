export class HttpError extends Error {
  status: number;
  code: string;
  /** More fields for the response body, beside `error`. */
  details?: Record<string, unknown>;

  constructor(status: number, code: string, message?: string, details?: Record<string, unknown>) {
    super(message ?? code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
