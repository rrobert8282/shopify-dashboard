export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly retryable: boolean
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: object;
  /** Shown when the server gives no reason. */
  failureMessage: string;
}

/** Calls an API route and returns its JSON, or throws an ApiError. */
export async function apiRequest<T>(
  path: string,
  { method = "GET", body, failureMessage }: RequestOptions
): Promise<T> {
  const response = await fetch(path, {
    method,
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });

  if (!response.ok) {
    const failure = await response.json().catch(() => null);
    throw new ApiError(
      failure?.error ?? failureMessage,
      response.status,
      failure?.code ?? "SHOPIFY_UNKNOWN",
      failure?.retryable ?? false
    );
  }

  return response.json();
}
