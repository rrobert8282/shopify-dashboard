import { expect, test } from "../support/fixtures";
import {
  actionFailed,
  expectJson,
  PROBLEMS,
  SHOPIFY_FAILURES,
  testShopifyFailures,
  validationFailed,
} from "../support/expectations";

const URL = "/api/widgets/edit_product";
const PRODUCT = "gid://shopify/Product/1";
const UPDATE = {
  productId: PRODUCT,
  variantId: "gid://shopify/ProductVariant/1",
  inventoryItemId: "gid://shopify/InventoryItem/1",
  title: "Renamed tote",
  price: "22.00",
  stock: "0",
};

test("updates title, price, and stock, and refreshes top products", async ({ api, shopify }) => {
  await api.get("/api/widgets/top_products");

  await expectJson(await api.patch(URL, { data: UPDATE }), 200, { success: true, gid: PRODUCT });
  expect((await shopify.state()).products[0]).toMatchObject({ title: "Renamed tote", price: "22.00", stock: 0 });

  const { rows } = await (await api.get("/api/widgets/top_products")).json();
  expect(rows[1].label).toBe("Renamed tote");
});

test("editing does not publish or log", async ({ api, db, shopify }) => {
  await api.patch(URL, { data: UPDATE });

  expect(await shopify.calls("PublishToOnlineStore")).toHaveLength(0);
  expect(await db.demoActivityLog.count()).toBe(0);
});

test("requires every field but accepts numeric zero stock", async ({ api }) => {
  for (const field of ["productId", "variantId", "price", "stock"]) {
    const response = await api.patch(URL, { data: { ...UPDATE, [field]: undefined } });
    await expectJson(response, 400, { error: "Missing required fields" });
  }
  expect((await api.patch(URL, { data: { ...UPDATE, stock: 0 } })).status()).toBe(200);
});

test("rejects invalid stock before calling Shopify", async ({ api, shopify }) => {
  const response = await api.patch(URL, { data: { ...UPDATE, stock: "-1" } });

  await expectJson(response, 400, validationFailed("Stock must be a non-negative whole number"));
  expect(await shopify.calls("UpdateProduct")).toHaveLength(0);
});

const USER_ERRORS = [
  ["UpdateProduct", `Update product: ${PROBLEMS}`],
  ["UpdateVariantPrice", `Set price: ${PROBLEMS}`],
  ["SetInventoryTracked", `Enable inventory tracking: ${PROBLEMS}`],
  ["SetInventoryQuantities", `Set stock: ${PROBLEMS}`],
];

for (const [operation, message] of USER_ERRORS) {
  test(`reports ${operation} user errors`, async ({ api, shopify }) => {
    await shopify.fail(operation, "user-error");
    await expectJson(await api.patch(URL, { data: UPDATE }), 502, actionFailed(message));
  });
}

// Known defect: every Shopify failure is reported as a validation error.
testShopifyFailures(
  "UpdateProduct",
  (api) => api.patch(URL, { data: UPDATE }),
  SHOPIFY_FAILURES.map(([failure, , body]) => [
    failure,
    400,
    { ...body, code: "ACTION_VALIDATION", retryable: false },
  ])
);

test("deletes a product with its log and refreshes top products", async ({ api, db, shopify, user }) => {
  await db.demoActivityLog.create({ data: { userId: user.id, action: "product_create", shopifyGid: PRODUCT } });
  await api.get("/api/widgets/top_products");

  await expectJson(await api.delete(URL, { data: { productId: PRODUCT } }), 200, { success: true });
  expect((await shopify.state()).products.map((product) => product.title)).toEqual(["Ceramic mug"]);
  expect(await db.demoActivityLog.count()).toBe(0);

  const { rows } = await (await api.get("/api/widgets/top_products")).json();
  expect(rows).toEqual([{ label: "Ceramic mug", value: "6 sold" }]);
});

test("delete requires a product id", async ({ api }) => {
  await expectJson(await api.delete(URL, { data: {} }), 400, { error: "Missing productId" });
  await expectJson(await api.delete(URL), 400, { error: "Missing productId" });
});

test("delete reports user errors and keeps the log", async ({ api, db, shopify }) => {
  await db.demoActivityLog.create({ data: { action: "product_create", shopifyGid: PRODUCT } });
  await shopify.fail("DeleteProduct", "user-error");

  await expectJson(await api.delete(URL, { data: { productId: PRODUCT } }), 502, actionFailed(PROBLEMS));
  expect(await db.demoActivityLog.count()).toBe(1);
});

test("delete accepts a response without a deleted id", async ({ api, shopify }) => {
  await shopify.fail("DeleteProduct", "empty");
  await expectJson(await api.delete(URL, { data: { productId: PRODUCT } }), 200, { success: true });
});

testShopifyFailures("DeleteProduct", (api) => api.delete(URL, { data: { productId: PRODUCT } }));

test("a null body is a server error", async ({ api }) => {
  const request = { headers: { "Content-Type": "application/json" }, data: "null" };

  expect((await api.patch(URL, request)).status()).toBe(500);
  expect((await api.delete(URL, request)).status()).toBe(500);
});
