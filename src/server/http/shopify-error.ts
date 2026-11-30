import { isShopifyApiError } from "@/server/shopify/errors";
import type { ShopifyErrorCode } from "@/shared/shopify-error-code";

const STATUS_BY_CODE: Record<ShopifyErrorCode, number> = {
  SHOPIFY_RATE_LIMITED: 429,
  SHOPIFY_AUTHENTICATION: 401,
  SHOPIFY_NETWORK: 503,
  SHOPIFY_UNKNOWN: 502,
};

export interface ShopifyErrorResponse {
  status: number;
  body: { error: string; code: ShopifyErrorCode; retryable: boolean };
}

export function mapShopifyErrorToResponse(
  error: unknown,
  fallbackMessage = "Shopify could not complete the request."
): ShopifyErrorResponse {
  if (isShopifyApiError(error)) {
    const { message, code, retryable } = error;
    return { status: STATUS_BY_CODE[code], body: { error: message, code, retryable } };
  }

  return {
    status: 502,
    body: { error: fallbackMessage, code: "SHOPIFY_UNKNOWN", retryable: false },
  };
}
