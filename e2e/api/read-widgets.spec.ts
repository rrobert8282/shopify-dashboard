import { expect, test } from "../support/fixtures";
import { expectJson, testShopifyFailures } from "../support/expectations";

const RESULTS: [string, object][] = [
  ["orders_count", { type: "metric", value: "4" }],
  ["customers_count", { type: "metric", value: "1" }],
  ["revenue_30d", { type: "metric", value: "$150.50" }],
  ["revenue_30d?days=7", { type: "metric", value: "$100.00" }],
  ["revenue_30d?days=90", { type: "metric", value: "$175.50" }],
  ["revenue_30d?days=5", { type: "metric", value: "$150.50" }],
  [
    "recent_orders?limit=3",
    {
      type: "list",
      rows: [
        { label: "#1004", value: "$100.00" },
        { label: "#1003", value: "$50.50" },
        { label: "#1002", value: "$25.00" },
      ],
    },
  ],
  [
    "top_products",
    {
      type: "list",
      rows: [
        { label: "Ceramic mug", value: "6 sold" },
        { label: "Canvas tote", value: "3 sold" },
      ],
    },
  ],
];

for (const [path, body] of RESULTS) {
  test(`loads ${path}`, async ({ api }) => {
    await expectJson(await api.get(`/api/widgets/${path}`), 200, body);
  });
}

test("caches each widget and normalized config", async ({ api, shopify }) => {
  await api.get("/api/widgets/recent_orders");
  await api.get("/api/widgets/recent_orders?limit=5");
  await api.get("/api/widgets/recent_orders?limit=999");
  expect(await shopify.calls("RecentOrders")).toHaveLength(1);

  await api.get("/api/widgets/recent_orders?limit=10");
  expect(await shopify.calls("RecentOrders")).toHaveLength(2);
});

test("does not cache failures", async ({ api, shopify }) => {
  await shopify.fail("OrdersCount", "throttled");
  expect((await api.get("/api/widgets/orders_count")).status()).toBe(429);

  await shopify.recover();
  expect((await api.get("/api/widgets/orders_count")).status()).toBe(200);
});

test("rejects unknown widgets and widgets without data", async ({ api }) => {
  await expectJson(await api.get("/api/widgets/nope"), 404, { error: "Unknown widget key" });

  for (const key of ["create_product", "create_collection", "create_customer", "create_order"]) {
    await expectJson(await api.get(`/api/widgets/${key}`), 404, { error: "No data available" });
  }
});

testShopifyFailures("OrdersCount", (api) => api.get("/api/widgets/orders_count"));
testShopifyFailures("CustomersCount", (api) => api.get("/api/widgets/customers_count"));
testShopifyFailures("RecentOrders", (api) => api.get("/api/widgets/recent_orders"));
testShopifyFailures("RevenueByRange", (api) => api.get("/api/widgets/revenue_30d"));
testShopifyFailures("TopProductOrders", (api) => api.get("/api/widgets/top_products"));
