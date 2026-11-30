import type { APIRequestContext, APIResponse } from "@playwright/test";
import { expect, test } from "./fixtures";
import type { Failure } from "./fake-shopify";

export const RATE_LIMITED = { error: "Too many actions — please wait a moment and try again." };
export const PROBLEMS = "First problem, Second problem";

/** How every endpoint reports Shopify failures. */
export const SHOPIFY_FAILURES: [Failure, number, object][] = [
  ["throttled", 429, { error: "Shopify is busy. Try again shortly.", code: "SHOPIFY_RATE_LIMITED", retryable: true }],
  ["unauthorized", 401, { error: "Shopify connection needs to be reauthorized.", code: "SHOPIFY_AUTHENTICATION", retryable: false }],
  ["server-error", 503, { error: "Shopify is temporarily unreachable.", code: "SHOPIFY_NETWORK", retryable: true }],
  ["network", 503, { error: "Shopify is temporarily unreachable.", code: "SHOPIFY_NETWORK", retryable: true }],
  ["graphql-error", 502, { error: "Shopify could not complete the request.", code: "SHOPIFY_UNKNOWN", retryable: false }],
];

export async function expectJson(response: APIResponse, status: number, body: unknown) {
  expect({ status: response.status(), body: await response.json() }).toEqual({ status, body });
}

export function actionFailed(error: string) {
  return { error, code: "ACTION_FAILED", retryable: false };
}

export function validationFailed(error: string) {
  return { error, code: "ACTION_VALIDATION", retryable: false };
}

/** Declares one test that checks `send` against every Shopify failure. */
export function testShopifyFailures(
  operation: string,
  send: (api: APIRequestContext) => Promise<APIResponse>,
  failures = SHOPIFY_FAILURES
) {
  test(`maps ${operation} failures`, async ({ api, shopify }) => {
    for (const [failure, status, body] of failures) {
      await shopify.fail(operation, failure);
      await expectJson(await send(api), status, body);
    }
  });
}
