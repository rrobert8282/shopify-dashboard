import {
  ShopifyAuthenticationError,
  ShopifyNetworkError,
  ShopifyRateLimitError,
  ShopifyUnknownError,
  isShopifyApiError,
} from "@/server/shopify/errors";
import type { ShopifyErrorCode } from "@/shared/shopify-error-code";

export interface ShopifyErrorResponseBody {
  error: string;
  code: ShopifyErrorCode;
  retryable: boolean;
}

export interface ShopifyErrorResponse {
  status: number;
  body: ShopifyErrorResponseBody;
}

export function mapShopifyErrorToResponse(
  error: unknown,
  fallbackMessage = "Shopify could not complete the request."
): ShopifyErrorResponse {
  if (error instanceof ShopifyRateLimitError) {
    return {
      status: 429,
      body: {
        error: error.message,
        code: error.code,
        retryable: error.retryable,
      },
    };
  }

  if (error instanceof ShopifyAuthenticationError) {
    return {
      status: 401,
      body: {
        error: error.message,
        code: error.code,
        retryable: error.retryable,
      },
    };
  }

  if (error instanceof ShopifyNetworkError) {
    return {
      status: 503,
      body: {
        error: error.message,
        code: error.code,
        retryable: error.retryable,
      },
    };
  }

  if (error instanceof ShopifyUnknownError) {
    return {
      status: 502,
      body: {
        error: error.message,
        code: error.code,
        retryable: error.retryable,
      },
    };
  }

  if (isShopifyApiError(error)) {
    return {
      status: 502,
      body: {
        error: error.message,
        code: error.code,
        retryable: error.retryable,
      },
    };
  }

  return {
    status: 502,
    body: {
      error: fallbackMessage,
      code: "SHOPIFY_UNKNOWN",
      retryable: false,
    },
  };
}