import { describe, it, expect } from "vitest";
import {
  ShopifyAuthenticationError,
  ShopifyNetworkError,
  ShopifyRateLimitError,
  ShopifyUnknownError,
  classifyShopifyFailure,
} from "./errors";

describe("classifyShopifyFailure", () => {
  it("classifies a THROTTLED GraphQL error as rate limited", () => {
    const error = classifyShopifyFailure({
      status: 200,
      graphQLErrors: [
        {
          message: "Throttled",
          extensions: { code: "THROTTLED" },
        },
      ],
    });

    expect(error).toBeInstanceOf(ShopifyRateLimitError);
    expect(error.code).toBe("SHOPIFY_RATE_LIMITED");
    expect(error.retryable).toBe(true);
    expect(error.details).toBe("Throttled");
  });

  it("classifies HTTP 429 as rate limited", () => {
    const error = classifyShopifyFailure({ status: 429 });

    expect(error).toBeInstanceOf(ShopifyRateLimitError);
    expect(error.code).toBe("SHOPIFY_RATE_LIMITED");
  });

  it("classifies an UNAUTHENTICATED GraphQL error as authentication failure", () => {
    const error = classifyShopifyFailure({
      status: 200,
      graphQLErrors: [
        {
          message: "Invalid access token",
          extensions: { code: "UNAUTHENTICATED" },
        },
      ],
    });

    expect(error).toBeInstanceOf(ShopifyAuthenticationError);
    expect(error.code).toBe("SHOPIFY_AUTHENTICATION");
    expect(error.retryable).toBe(false);
  });

  it("classifies HTTP 401 as authentication failure", () => {
    const error = classifyShopifyFailure({ status: 401 });

    expect(error).toBeInstanceOf(ShopifyAuthenticationError);
    expect(error.code).toBe("SHOPIFY_AUTHENTICATION");
  });

  it("classifies a fetch rejection as a network failure", () => {
    const error = classifyShopifyFailure({
      cause: new TypeError("fetch failed"),
    });

    expect(error).toBeInstanceOf(ShopifyNetworkError);
    expect(error.code).toBe("SHOPIFY_NETWORK");
    expect(error.retryable).toBe(true);
    expect(error.details).toBe("fetch failed");
  });

  it("classifies an upstream 5xx response as a network failure", () => {
    const error = classifyShopifyFailure({ status: 503 });

    expect(error).toBeInstanceOf(ShopifyNetworkError);
    expect(error.code).toBe("SHOPIFY_NETWORK");
  });

  it("classifies an unrecognized GraphQL error as unknown", () => {
    const error = classifyShopifyFailure({
      status: 200,
      graphQLErrors: [
        {
          message: "Something unexpected happened",
          extensions: { code: "INTERNAL_ERROR" },
        },
      ],
    });

    expect(error).toBeInstanceOf(ShopifyUnknownError);
    expect(error.code).toBe("SHOPIFY_UNKNOWN");
    expect(error.retryable).toBe(false);
    expect(error.details).toBe("Something unexpected happened");
  });

  it("classifies an unrecognized HTTP failure as unknown", () => {
    const error = classifyShopifyFailure({ status: 400 });

    expect(error).toBeInstanceOf(ShopifyUnknownError);
    expect(error.code).toBe("SHOPIFY_UNKNOWN");
    expect(error.details).toBe("HTTP 400");
  });
});