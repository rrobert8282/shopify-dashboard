import { expect, test } from "../support/fixtures";
import { expectJson, PROBLEMS } from "../support/expectations";

const URL = "/api/admin/reset-demo-data";

test("deletes every logged resource, draft orders first and customers last", async ({ api, db, shopify }) => {
  const create = (key: string, data: object) => api.post(`/api/widgets/${key}/create`, { data });
  await create("create_customer", { firstName: "A", lastName: "B", email: "a@b.c" });
  await create("create_product", { title: "Scarf", price: "1", stock: "1" });
  await create("create_collection", { title: "Winter" });
  await create("create_order", { variantId: "gid://shopify/ProductVariant/1", quantity: "1" });

  await expectJson(await api.post(URL), 200, { deleted: 4, total: 4, errors: [] });

  const state = await shopify.state();
  expect([state.products.length, state.collections.length, state.customers.length]).toEqual([2, 1, 1]);
  expect(state.draftOrders).toEqual([]);
  expect(await db.demoActivityLog.count()).toBe(0);

  const deletions = (await shopify.allCalls()).map((call) => call.operation).filter((name) => name.startsWith("Delete"));
  expect(deletions).toHaveLength(4);
  expect(deletions[0]).toBe("DeleteDraftOrder");
  expect(deletions.at(-1)).toBe("DeleteCustomer");
});

test("with nothing logged reports zero and clears the widget cache", async ({ api, shopify }) => {
  await api.get("/api/widgets/orders_count");
  await expectJson(await api.post(URL), 200, { deleted: 0, total: 0, errors: [] });
  await api.get("/api/widgets/orders_count");

  expect(await shopify.calls("OrdersCount")).toHaveLength(2);
});

test("reports failures, continues, and keeps failed rows", async ({ api, db, shopify }) => {
  const product = "gid://shopify/Product/1";
  const customer = "gid://shopify/Customer/1";
  const order = "gid://shopify/Order/9";
  await db.demoActivityLog.create({ data: { action: "product_create", shopifyGid: product } });
  await db.demoActivityLog.create({ data: { action: "customer_create", shopifyGid: customer } });
  await db.demoActivityLog.create({ data: { action: "mystery", shopifyGid: order } });
  await shopify.fail("DeleteProduct", "user-error");

  const body = await (await api.post(URL)).json();

  expect(body).toMatchObject({ deleted: 1, total: 3 });
  expect(body.errors.sort()).toEqual([
    `Failed to delete ${product}: ${PROBLEMS}`,
    `No cleanup handler for action "mystery" (${order})`,
  ]);
  expect((await db.demoActivityLog.findMany()).map((row) => row.shopifyGid).sort()).toEqual([order, product]);
});

test("reports Shopify failures in the result", async ({ api, db, shopify }) => {
  const gid = "gid://shopify/Product/1";
  await db.demoActivityLog.create({ data: { action: "product_create", shopifyGid: gid } });
  await shopify.fail("DeleteProduct", "throttled");

  await expectJson(await api.post(URL), 200, {
    deleted: 0,
    total: 1,
    errors: [`Failed to delete ${gid}: Shopify is busy. Try again shortly.`],
  });
});
