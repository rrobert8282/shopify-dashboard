import { expect, test } from "../support/fixtures";

test("is public, uncached, and readable from any origin", async ({ anonymous }) => {
  const response = await anonymous.get("/api/health");
  const body = await response.json();

  expect(response.status()).toBe(200);
  expect(response.headers()).toMatchObject({ "cache-control": "no-store", "access-control-allow-origin": "*" });
  expect(body).toEqual({
    status: "ok",
    service: "shopify-dashboard",
    database: "connected",
    timestamp: expect.any(String),
  });
  expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
});
