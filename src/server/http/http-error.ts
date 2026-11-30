interface ErrorBody {
  error: string;
  code?: string;
  retryable?: boolean;
}

/** An expected failure, sent to the client as JSON. */
export class HttpError extends Error {
  readonly body: ErrorBody;

  constructor(readonly status: number, body: string | ErrorBody) {
    const payload = typeof body === "string" ? { error: body } : body;
    super(payload.error);
    this.name = "HttpError";
    this.body = payload;
  }
}
