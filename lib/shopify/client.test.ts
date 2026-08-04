import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { shopifyGraphQL } from "./client";
import {
  ShopifyAuthenticationError,
  ShopifyNetworkError,
  ShopifyRateLimitError,
  ShopifyUnknownError,
} from "./errors";

const mockedFetch = vi.fn<typeof fetch>();

function mockResponse(body: unknown, status = 200) {
  mockedFetch.mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: {
        "Content-Type": "application/json",
      },
    })
  );
}

beforeEach(() => {
  mockedFetch.mockReset();
  vi.stubGlobal("fetch", mockedFetch);
  vi.stubEnv(
    "SHOPIFY_STORE_DOMAIN",
    "test-store.myshopify.com"
  );
  vi.stubEnv("SHOPIFY_ADMIN_TOKEN", "test-token");
  vi.stubEnv("SHOPIFY_API_VERSION", "2026-07");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("shopifyGraphQL", () => {
  it("returns data from a successful GraphQL response", async () => {
    mockResponse({
      data: {
        shop: {
          name: "Test store",
        },
      },
    });

    const result = await shopifyGraphQL<{
      shop: { name: string };
    }>("query TestShop { shop { name } }", {
      first: 5,
    });

    expect(result).toEqual({
      shop: {
        name: "Test store",
      },
    });

    expect(mockedFetch).toHaveBeenCalledWith(
      "https://test-store.myshopify.com/admin/api/2026-07/graphql.json",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": "test-token",
        },
        body: JSON.stringify({
          query: "query TestShop { shop { name } }",
          variables: {
            first: 5,
          },
        }),
      })
    );
  });

  it("throws ShopifyRateLimitError for a THROTTLED GraphQL response", async () => {
    mockResponse({
      errors: [
        {
          message: "Throttled",
          extensions: {
            code: "THROTTLED",
          },
        },
      ],
    });

    await expect(
      shopifyGraphQL("query Test { shop { name } }")
    ).rejects.toBeInstanceOf(ShopifyRateLimitError);
  });

  it("throws ShopifyAuthenticationError for HTTP 401", async () => {
    mockResponse(
      {
        errors: [
          {
            message: "Invalid access token",
          },
        ],
      },
      401
    );

    await expect(
      shopifyGraphQL("query Test { shop { name } }")
    ).rejects.toBeInstanceOf(ShopifyAuthenticationError);
  });

  it("throws ShopifyNetworkError when fetch rejects", async () => {
    mockedFetch.mockRejectedValue(
      new TypeError("fetch failed")
    );

    await expect(
      shopifyGraphQL("query Test { shop { name } }")
    ).rejects.toBeInstanceOf(ShopifyNetworkError);
  });

  it("throws ShopifyNetworkError for an upstream 5xx response", async () => {
    mockResponse(
      {
        errors: [
          {
            message: "Service unavailable",
          },
        ],
      },
      503
    );

    await expect(
      shopifyGraphQL("query Test { shop { name } }")
    ).rejects.toBeInstanceOf(ShopifyNetworkError);
  });

  it("throws ShopifyUnknownError for an unrecognized GraphQL error", async () => {
    mockResponse({
      errors: [
        {
          message: "Unexpected failure",
          extensions: {
            code: "INTERNAL_ERROR",
          },
        },
      ],
    });

    await expect(
      shopifyGraphQL("query Test { shop { name } }")
    ).rejects.toBeInstanceOf(ShopifyUnknownError);
  });

  it("throws ShopifyUnknownError when Shopify returns no data", async () => {
    mockResponse({});

    await expect(
      shopifyGraphQL("query Test { shop { name } }")
    ).rejects.toBeInstanceOf(ShopifyUnknownError);
  });

  it("throws ShopifyUnknownError when required configuration is missing", async () => {
    vi.stubEnv("SHOPIFY_ADMIN_TOKEN", "");

    await expect(
      shopifyGraphQL("query Test { shop { name } }")
    ).rejects.toBeInstanceOf(ShopifyUnknownError);

    expect(mockedFetch).not.toHaveBeenCalled();
  });
});