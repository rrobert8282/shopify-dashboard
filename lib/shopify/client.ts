import {
  ShopifyUnknownError,
  classifyShopifyFailure,
  type ShopifyGraphQLError,
} from "@/lib/shopify/errors";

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
  const adminToken = process.env.SHOPIFY_ADMIN_TOKEN;
  const apiVersion = process.env.SHOPIFY_API_VERSION ?? "2026-07";

  if (!storeDomain || !adminToken) {
    throw new ShopifyUnknownError(
      "Missing SHOPIFY_STORE_DOMAIN or SHOPIFY_ADMIN_TOKEN env vars"
    );
  }

  return {
    storeDomain,
    adminToken,
    apiVersion,
  };
}

function describeCause(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/**
 * Server-only. Never import this from a client component.
 * Wraps calls to the Shopify Admin GraphQL API using a single
 * Custom App token (fixed data source — see architecture spec).
 */
export async function shopifyGraphQL<T>(
  query: string,
  variables?: Record<string, unknown>
): Promise<T> {
  const { storeDomain, adminToken, apiVersion } =
    getShopifyConfig();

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
    json = (await response.json()) as ShopifyGraphQLResponse<T>;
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