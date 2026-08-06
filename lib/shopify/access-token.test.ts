import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  clearShopifyAccessTokenCache,
  getShopifyAccessToken,
} from "./access-token";
import {
  ShopifyAuthenticationError,
  ShopifyNetworkError,
  ShopifyUnknownError,
} from "./errors";

const mockedFetch = vi.fn<typeof fetch>();

function tokenResponse(
  accessToken: string,
  expiresIn = 3600
) {
  return new Response(
    JSON.stringify({
      access_token: accessToken,
      scope: "write_products",
      expires_in: expiresIn,
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
      },
    }
  );
}

beforeEach(() => {
  clearShopifyAccessTokenCache();
  mockedFetch.mockReset();

  vi.stubGlobal("fetch", mockedFetch);
  vi.stubEnv(
    "SHOPIFY_STORE_DOMAIN",
    "test-store.myshopify.com"
  );
  vi.stubEnv("SHOPIFY_CLIENT_ID", "test-client-id");
  vi.stubEnv(
    "SHOPIFY_CLIENT_SECRET",
    "test-client-secret"
  );
});

afterEach(() => {
  clearShopifyAccessTokenCache();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("getShopifyAccessToken", () => {
  it("exchanges client credentials for an access token", async () => {
    mockedFetch.mockResolvedValue(
      tokenResponse("generated-token")
    );

    await expect(
      getShopifyAccessToken()
    ).resolves.toBe("generated-token");

    expect(mockedFetch).toHaveBeenCalledTimes(1);

    const [url, init] = mockedFetch.mock.calls[0];

    expect(url).toBe(
      "https://test-store.myshopify.com/admin/oauth/access_token"
    );

    expect(init).toEqual(
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type":
            "application/x-www-form-urlencoded",
        },
      })
    );

    expect(String(init?.body)).toBe(
      "grant_type=client_credentials&client_id=test-client-id&client_secret=test-client-secret"
    );
  });

  it("reuses an unexpired cached token", async () => {
    mockedFetch.mockResolvedValue(
      tokenResponse("cached-token")
    );

    expect(await getShopifyAccessToken()).toBe(
      "cached-token"
    );

    expect(await getShopifyAccessToken()).toBe(
      "cached-token"
    );

    expect(mockedFetch).toHaveBeenCalledTimes(1);
  });

  it("deduplicates simultaneous token requests", async () => {
    let resolveResponse:
      | ((response: Response) => void)
      | undefined;

    mockedFetch.mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveResponse = resolve;
      })
    );

    const first = getShopifyAccessToken();
    const second = getShopifyAccessToken();

    expect(mockedFetch).toHaveBeenCalledTimes(1);

    resolveResponse?.(tokenResponse("shared-token"));

    await expect(first).resolves.toBe("shared-token");
    await expect(second).resolves.toBe("shared-token");
  });

  it("refreshes a token shortly before expiration", async () => {
    const now = 1_000_000;
    const dateNow = vi
      .spyOn(Date, "now")
      .mockReturnValue(now);

    mockedFetch
      .mockResolvedValueOnce(
        tokenResponse("first-token", 120)
      )
      .mockResolvedValueOnce(
        tokenResponse("second-token", 120)
      );

    expect(await getShopifyAccessToken()).toBe(
      "first-token"
    );

    dateNow.mockReturnValue(now + 61_000);

    expect(await getShopifyAccessToken()).toBe(
      "second-token"
    );

    expect(mockedFetch).toHaveBeenCalledTimes(2);
  });

  it("classifies a rejected request as a network failure", async () => {
    mockedFetch.mockRejectedValue(
      new TypeError("fetch failed")
    );

    await expect(
      getShopifyAccessToken()
    ).rejects.toBeInstanceOf(ShopifyNetworkError);
  });

  it("classifies rejected credentials as authentication failure", async () => {
    mockedFetch.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: "invalid_client",
          error_description:
            "Client credentials are invalid",
        }),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json",
          },
        }
      )
    );

    await expect(
      getShopifyAccessToken()
    ).rejects.toBeInstanceOf(
      ShopifyAuthenticationError
    );
  });

  it("rejects an invalid successful token response", async () => {
    mockedFetch.mockResolvedValue(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
        },
      })
    );

    await expect(
      getShopifyAccessToken()
    ).rejects.toBeInstanceOf(ShopifyUnknownError);
  });

  it("rejects missing client configuration without fetching", async () => {
    vi.stubEnv("SHOPIFY_CLIENT_SECRET", "");

    await expect(
      getShopifyAccessToken()
    ).rejects.toBeInstanceOf(ShopifyUnknownError);

    expect(mockedFetch).not.toHaveBeenCalled();
  });
});
