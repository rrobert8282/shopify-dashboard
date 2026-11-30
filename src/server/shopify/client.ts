import { getShopifyAccessToken } from "@/server/shopify/access-token";
import {
  ShopifyUnknownError,
  classifyShopifyFailure,
  type ShopifyGraphQLError,
} from "@/server/shopify/errors";

interface ShopifyGraphQLResponse<T> {
  data?: T;
  errors?: ShopifyGraphQLError[];
  extensions?: {
    cost?: {
      requestedQueryCost: number;
      actualQueryCost: number;
      throttleStatus: {
        maximumAvailable: number;
        currentlyAvailable: number;
        restoreRate: number;
      };
    };
  };
}

function getShopifyConfig() {
  const storeDomain = process.env.SHOPIFY_STORE_DOMAIN;
  const apiVersion =
    process.env.SHOPIFY_API_VERSION ?? "2026-07";

  if (!storeDomain) {
    throw new ShopifyUnknownError(
      "Missing SHOPIFY_STORE_DOMAIN env var"
    );
  }

  return {
    storeDomain,
    apiVersion,
  };
}

function describeCause(cause: unknown): string {
  return cause instanceof Error
    ? cause.message
    : String(cause);
}

/**
 * Server-only. Never import this from a client component.
 * Retrieves and caches a short-lived Shopify access token using
 * the fixed demo store's client credentials.
 */
export async function shopifyGraphQL<T>(
  query: string,
  variables?: Record<string, unknown>
): Promise<T> {
  const { storeDomain, apiVersion } =
    getShopifyConfig();

  const adminToken = await getShopifyAccessToken();

  let response: Response;

  try {
    response = await fetch(
      `https://${storeDomain}/admin/api/${apiVersion}/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": adminToken,
        },
        body: JSON.stringify({ query, variables }),
      }
    );
  } catch (cause) {
    throw classifyShopifyFailure({ cause });
  }

  let json: ShopifyGraphQLResponse<T>;

  try {
    json =
      (await response.json()) as ShopifyGraphQLResponse<T>;
  } catch (cause) {
    if (!response.ok) {
      throw classifyShopifyFailure({
        status: response.status,
      });
    }

    throw new ShopifyUnknownError(
      `Shopify returned invalid JSON: ${describeCause(cause)}`
    );
  }

  if (!response.ok || json.errors?.length) {
    throw classifyShopifyFailure({
      status: response.status,
      graphQLErrors: json.errors,
    });
  }

  if (json.data === undefined) {
    throw new ShopifyUnknownError(
      "Shopify GraphQL returned no data"
    );
  }

  return json.data;
}