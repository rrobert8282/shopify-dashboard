export type ShopifyErrorCode =
  | "SHOPIFY_RATE_LIMITED"
  | "SHOPIFY_AUTHENTICATION"
  | "SHOPIFY_NETWORK"
  | "SHOPIFY_UNKNOWN";

export interface ShopifyGraphQLError {
  message: string;
  extensions?: {
    code?: string;
    [key: string]: unknown;
  };
}

export class ShopifyApiError extends Error {
  constructor(
    message: string,
    public readonly code: ShopifyErrorCode,
    public readonly retryable: boolean,
    public readonly details?: string
  ) {
    super(message);
    this.name = "ShopifyApiError";
  }
}

export class ShopifyRateLimitError extends ShopifyApiError {
  constructor(details?: string) {
    super(
      "Shopify is busy. Try again shortly.",
      "SHOPIFY_RATE_LIMITED",
      true,
      details
    );
    this.name = "ShopifyRateLimitError";
  }
}

export class ShopifyAuthenticationError extends ShopifyApiError {
  constructor(details?: string) {
    super(
      "Shopify connection needs to be reauthorized.",
      "SHOPIFY_AUTHENTICATION",
      false,
      details
    );
    this.name = "ShopifyAuthenticationError";
  }
}

export class ShopifyNetworkError extends ShopifyApiError {
  constructor(details?: string) {
    super(
      "Shopify is temporarily unreachable.",
      "SHOPIFY_NETWORK",
      true,
      details
    );
    this.name = "ShopifyNetworkError";
  }
}

export class ShopifyUnknownError extends ShopifyApiError {
  constructor(details?: string) {
    super(
      "Shopify could not complete the request.",
      "SHOPIFY_UNKNOWN",
      false,
      details
    );
    this.name = "ShopifyUnknownError";
  }
}

interface ClassifyShopifyFailureInput {
  status?: number;
  graphQLErrors?: readonly ShopifyGraphQLError[];
  cause?: unknown;
}

function formatGraphQLErrors(
  errors: readonly ShopifyGraphQLError[] | undefined
): string | undefined {
  if (!errors?.length) return undefined;
  return errors.map((error) => error.message).join(", ");
}

function formatCause(cause: unknown): string | undefined {
  if (cause instanceof Error) return cause.message;
  if (cause === undefined) return undefined;
  return String(cause);
}

export function classifyShopifyFailure({
  status,
  graphQLErrors,
  cause,
}: ClassifyShopifyFailureInput): ShopifyApiError {
  const codes = new Set(
    (graphQLErrors ?? [])
      .map((error) => error.extensions?.code?.toUpperCase())
      .filter((code): code is string => Boolean(code))
  );

  const details =
    formatGraphQLErrors(graphQLErrors) ??
    formatCause(cause) ??
    (status === undefined ? undefined : `HTTP ${status}`);

  if (status === 401 || codes.has("UNAUTHENTICATED")) {
    return new ShopifyAuthenticationError(details);
  }

  if (status === 429 || codes.has("THROTTLED")) {
    return new ShopifyRateLimitError(details);
  }

  if (cause !== undefined || (status !== undefined && status >= 500)) {
    return new ShopifyNetworkError(details);
  }

  return new ShopifyUnknownError(details);
}

export function isShopifyApiError(
  error: unknown
): error is ShopifyApiError {
  return error instanceof ShopifyApiError;
}