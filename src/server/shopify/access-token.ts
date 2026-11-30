import "server-only";
import {
  ShopifyAuthenticationError,
  ShopifyUnknownError,
  classifyShopifyFailure,
} from "@/server/shopify/errors";

interface TokenResponse {
  access_token?: unknown;
  expires_in?: unknown;
  error?: unknown;
  error_description?: unknown;
}

const REFRESH_BUFFER_MS = 60_000;

let cachedToken: { value: string; expiresAt: number } | null = null;
let pendingRequest: Promise<string> | null = null;

/** Returns a cached token, sharing one refresh between concurrent callers. */
export async function getShopifyAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt - REFRESH_BUFFER_MS) {
    return cachedToken.value;
  }

  pendingRequest ??= requestAccessToken().finally(() => {
    pendingRequest = null;
  });
  return pendingRequest;
}

export function clearShopifyAccessTokenCache() {
  cachedToken = null;
  pendingRequest = null;
}

async function requestAccessToken(): Promise<string> {
  const response = await postTokenRequest();
  const body = (await response.json().catch(() => null)) as TokenResponse | null;

  if (response.status === 429 || response.status >= 500) {
    throw classifyShopifyFailure({ status: response.status });
  }
  if (!response.ok) {
    throw new ShopifyAuthenticationError(describeFailure(body, response.status));
  }
  if (!body) {
    throw new ShopifyUnknownError("Shopify token endpoint returned invalid JSON");
  }

  const { access_token: value, expires_in: expiresIn } = body;
  if (typeof value !== "string" || typeof expiresIn !== "number" || expiresIn <= 0) {
    throw new ShopifyUnknownError("Shopify token endpoint returned an invalid token response");
  }

  cachedToken = { value, expiresAt: Date.now() + expiresIn * 1000 };
  return value;
}

async function postTokenRequest(): Promise<Response> {
  const {
    SHOPIFY_STORE_DOMAIN: storeDomain,
    SHOPIFY_CLIENT_ID: clientId,
    SHOPIFY_CLIENT_SECRET: clientSecret,
  } = process.env;

  if (!storeDomain || !clientId || !clientSecret) {
    throw new ShopifyUnknownError("Missing Shopify store domain or client credentials");
  }

  try {
    return await fetch(`https://${storeDomain}/admin/oauth/access_token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
  } catch (cause) {
    throw classifyShopifyFailure({ cause });
  }
}

function describeFailure(body: TokenResponse | null, status: number): string {
  if (typeof body?.error_description === "string") return body.error_description;
  if (typeof body?.error === "string") return body.error;
  return `Shopify token request failed with HTTP ${status}`;
}
