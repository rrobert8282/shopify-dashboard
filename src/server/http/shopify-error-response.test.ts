import { describe, expect, it } from "vitest";
import {
  ShopifyAuthenticationError,
  ShopifyNetworkError,
  ShopifyRateLimitError,
  ShopifyUnknownError,
} from "@/server/shopify/errors";
import { mapShopifyErrorToResponse } from "./shopify-error-response";

describe("mapShopifyErrorToResponse", () => {
  it("maps rate-limit errors to HTTP 429", () => {
    const result = mapShopifyErrorToResponse(
      new ShopifyRateLimitError("Throttled")
    );

    expect(result).toEqual({
      status: 429,
      body: {
        error: "Shopify is busy. Try again shortly.",
        code: "SHOPIFY_RATE_LIMITED",
        retryable: true,
      },
    });
  });

  it("maps authentication errors to HTTP 401", () => {
    const result = mapShopifyErrorToResponse(
      new ShopifyAuthenticationError("Invalid token")
    );

    expect(result).toEqual({
      status: 401,
      body: {
        error: "Shopify connection needs to be reauthorized.",
        code: "SHOPIFY_AUTHENTICATION",
        retryable: false,
      },
    });
  });

  it("maps network errors to HTTP 503", () => {
    const result = mapShopifyErrorToResponse(
      new ShopifyNetworkError("fetch failed")
    );

    expect(result).toEqual({
      status: 503,
      body: {
        error: "Shopify is temporarily unreachable.",
        code: "SHOPIFY_NETWORK",
        retryable: true,
      },
    });
  });

  it("maps unknown Shopify errors to HTTP 502", () => {
    const result = mapShopifyErrorToResponse(
      new ShopifyUnknownError("Unexpected response")
    );

    expect(result).toEqual({
      status: 502,
      body: {
        error: "Shopify could not complete the request.",
        code: "SHOPIFY_UNKNOWN",
        retryable: false,
      },
    });
  });

  it("uses the supplied fallback without leaking unrelated error details", () => {
    const result = mapShopifyErrorToResponse(
      new Error("Sensitive internal detail"),
      "Failed to load widget data"
    );

    expect(result).toEqual({
      status: 502,
      body: {
        error: "Failed to load widget data",
        code: "SHOPIFY_UNKNOWN",
        retryable: false,
      },
    });
  });
});