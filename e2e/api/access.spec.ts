import { expect, test } from "../support/fixtures";
import { RATE_LIMITED, expectJson } from "../support/expectations";

const PROTECTED = [
  ["GET", "/api/layout"],
  ["POST", "/api/layout"],
  ["PATCH", "/api/layout"],
  ["GET", "/api/widgets/orders_count"],
  ["POST", "/api/widgets/create_product/create"],
  ["GET", "/api/widgets/create_order/customers"],
  ["PATCH", "/api/widgets/edit_product"],
  ["DELETE", "/api/widgets/edit_product"],
  ["GET", "/api/widgets/edit_product/list"],
  ["PATCH", "/api/widgets/edit_collection"],
  ["DELETE", "/api/widgets/edit_collection"],
  ["GET", "/api/widgets/edit_collection/list"],
  ["GET", "/api/widgets/edit_collection/products"],
  ["POST", "/api/widgets/edit_collection/products"],
  ["DELETE", "/api/widgets/edit_collection/products"],
  ["POST", "/api/admin/reset-demo-data"],
];

const RATE_LIMITED_ROUTES = [
  ["POST", "/api/widgets/create_product/create"],
  ["POST", "/api/widgets/unknown/create"],
  ["PATCH", "/api/widgets/edit_product"],
  ["DELETE", "/api/widgets/edit_product"],
  ["PATCH", "/api/widgets/edit_collection"],
  ["DELETE", "/api/widgets/edit_collection"],
  ["POST", "/api/widgets/edit_collection/products"],
  ["DELETE", "/api/widgets/edit_collection/products"],
  ["POST", "/api/admin/reset-demo-data"],
];

for (const [method, path] of PROTECTED) {
  test(`${method} ${path} redirects anonymous requests to login`, async ({ anonymous }) => {
    const response = await anonymous.fetch(path, { method, maxRedirects: 0 });

    expect(response.status()).toBe(307);
    expect(new URL(response.headers().location, "http://localhost").pathname).toBe("/login");
  });
}

test("pages redirect by session state", async ({ anonymous, api }) => {
  const dashboard = await anonymous.get("/", { maxRedirects: 0 });
  expect(dashboard.headers().location).toContain("/login");

  for (const path of ["/login", "/signup"]) {
    expect((await anonymous.get(path, { maxRedirects: 0 })).status()).toBe(200);
    const response = await api.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(new URL(response.headers().location, "http://localhost").pathname).toBe("/");
  }
});

for (const [method, path] of RATE_LIMITED_ROUTES) {
  test(`${method} ${path} checks the rate limit before validating`, async ({ api, db, user }) => {
    await db.rateLimitEvent.createMany({
      data: Array.from({ length: 5 }, () => ({ userId: user.id, action: "action" })),
    });

    await expectJson(await api.fetch(path, { method }), 429, RATE_LIMITED);
  });
}

test("invalid requests consume the rate limit and old events expire", async ({ api, db, user }) => {
  for (let i = 0; i < 5; i++) {
    expect((await api.patch("/api/widgets/edit_product", { data: {} })).status()).toBe(400);
  }
  expect((await api.patch("/api/widgets/edit_product", { data: {} })).status()).toBe(429);
  expect(await db.rateLimitEvent.count({ where: { userId: user.id } })).toBe(5);

  await db.rateLimitEvent.updateMany({ data: { createdAt: new Date(Date.now() - 61_000) } });
  expect((await api.patch("/api/widgets/edit_product", { data: {} })).status()).toBe(400);
});

test("reads and layout changes are not rate limited", async ({ api, db, user }) => {
  await api.get("/api/widgets/orders_count");
  await api.get("/api/widgets/edit_product/list");
  await api.post("/api/layout", { data: { widgetKeys: [] } });

  expect(await db.rateLimitEvent.count({ where: { userId: user.id } })).toBe(0);
});

test("methods that a route does not implement return 405", async ({ api }) => {
  expect((await api.get("/api/widgets/edit_product")).status()).toBe(405);
  expect((await api.get("/api/widgets/edit_collection")).status()).toBe(405);
  expect((await api.get("/api/widgets/create_product/create")).status()).toBe(405);
  expect((await api.get("/api/admin/reset-demo-data")).status()).toBe(405);
});
