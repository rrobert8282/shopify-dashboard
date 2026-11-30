import "server-only";
import {
  ShopifyAuthenticationError,
  ShopifyUnknownError,
  classifyShopifyFailure,
} from "@/server/shopify/errors";

interface ShopifyTokenResponse {
  access_token?: unknown;
  expires_in?: unknown;
  error?: unknown;
  error_description?: unknown;
}

interface CachedAccessToken {
  value: string;
  expiresAt: number;
}

const TOKEN_REFRESH_BUFFER_MS = 60_000;

let cachedToken: CachedAccessToken | null = null;
let pendingTokenRequest: Promise<string> | null = null;

function getTokenConfig() {
  const storeDomain = process.env.SHOPIFY_STORE_DOMAIN;
  const clientId = process.env.SHOPIFY_CLIENT_ID;
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;

  if (!storeDomain || !clientId || !clientSecret) {
    throw new ShopifyUnknownError(
      "Missing Shopify store domain or client credentials"
    );
  }

  return {
    storeDomain,
    clientId,
    clientSecret,
  };
}

function describeTokenFailure(
  body: ShopifyTokenResponse,
  status: number
): string {
  if (typeof body.error_description === "string") {
    return body.error_description;
  }

  if (typeof body.error === "string") {
    return body.error;
  }

  return `Shopify token request failed with HTTP ${status}`;
}

async function requestAccessToken(): Promise<string> {
  const { storeDomain, clientId, clientSecret } =
    getTokenConfig();

  let response: Response;

  try {
    response = await fetch(
      `https://${storeDomain}/admin/oauth/access_token`,
      {
        method: "POST",
        headers: {
          "Content-Type":
            "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: clientId,
          client_secret: clientSecret,
        }),
      }
    );
  } catch (cause) {
    throw classifyShopifyFailure({ cause });
  }

  let body: ShopifyTokenResponse;

  try {
    body = (await response.json()) as ShopifyTokenResponse;
  } catch {
    if (response.status === 429 || response.status >= 500) {
      throw classifyShopifyFailure({
        status: response.status,
      });
    }

    if (!response.ok) {
      throw new ShopifyAuthenticationError(
        `Shopify token request failed with HTTP ${response.status}`
      );
    }

    throw new ShopifyUnknownError(
      "Shopify token endpoint returned invalid JSON"
    );
  }

  if (!response.ok) {
    const details = describeTokenFailure(
      body,
      response.status
    );

    if (
      response.status === 429 ||
      response.status >= 500
    ) {
      throw classifyShopifyFailure({
        status: response.status,
      });
    }

    throw new ShopifyAuthenticationError(details);
  }

  if (
    typeof body.access_token !== "string" ||
    typeof body.expires_in !== "number" ||
    body.expires_in <= 0
  ) {
    throw new ShopifyUnknownError(
      "Shopify token endpoint returned an invalid token response"
    );
  }

  cachedToken = {
    value: body.access_token,
    expiresAt: Date.now() + body.expires_in * 1000,
  };

  return cachedToken.value;
}

export async function getShopifyAccessToken(): Promise<string> {
  const now = Date.now();

  if (
    cachedToken &&
    now <
      cachedToken.expiresAt -
        TOKEN_REFRESH_BUFFER_MS
  ) {
    return cachedToken.value;
  }

  if (pendingTokenRequest) {
    return pendingTokenRequest;
  }

  pendingTokenRequest = requestAccessToken().finally(() => {
    pendingTokenRequest = null;
  });

  return pendingTokenRequest;
}

export function clearShopifyAccessTokenCache() {
  cachedToken = null;
  pendingTokenRequest = null;
}
