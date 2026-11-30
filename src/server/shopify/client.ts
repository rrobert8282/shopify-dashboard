import "server-only";
import { getShopifyAccessToken } from "@/server/shopify/access-token";
import {
  ShopifyUnknownError,
  classifyShopifyFailure,
  type ShopifyGraphQLError,
} from "@/server/shopify/errors";

const DEFAULT_API_VERSION = "2026-07";

interface GraphQLResponse<T> {
  data?: T;
  errors?: ShopifyGraphQLError[];
}

/** Runs an Admin API operation against the configured store. */
export async function shopifyGraphQL<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const response = await post({ query, variables });
  const body = await parseBody<T>(response);

  if (!response.ok || body.errors?.length) {
    throw classifyShopifyFailure({ status: response.status, graphQLErrors: body.errors });
  }
  if (body.data === undefined) {
    throw new ShopifyUnknownError("Shopify GraphQL returned no data");
  }
  return body.data;
}

async function post(body: object): Promise<Response> {
  const storeDomain = process.env.SHOPIFY_STORE_DOMAIN;
  const apiVersion = process.env.SHOPIFY_API_VERSION ?? DEFAULT_API_VERSION;
  if (!storeDomain) throw new ShopifyUnknownError("Missing SHOPIFY_STORE_DOMAIN env var");

  const token = await getShopifyAccessToken();

  try {
    return await fetch(`https://${storeDomain}/admin/api/${apiVersion}/graphql.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": token },
      body: JSON.stringify(body),
    });
  } catch (cause) {
    throw classifyShopifyFailure({ cause });
  }
}

async function parseBody<T>(response: Response): Promise<GraphQLResponse<T>> {
  try {
    return (await response.json()) as GraphQLResponse<T>;
  } catch (cause) {
    if (!response.ok) throw classifyShopifyFailure({ status: response.status });

    const details = cause instanceof Error ? cause.message : String(cause);
    throw new ShopifyUnknownError(`Shopify returned invalid JSON: ${details}`);
  }
}
