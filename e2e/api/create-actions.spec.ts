import { expect, test } from "../support/fixtures";
import { actionFailed, expectJson, PROBLEMS, testShopifyFailures, validationFailed } from "../support/expectations";

const createUrl = (key: string) => `/api/widgets/${key}/create`;
const PRODUCT = { title: "Scarf", price: "30.00", stock: "7" };
const CUSTOMER = { firstName: " Alan ", lastName: " Turing ", email: " alan@example.com " };
const ORDER = { variantId: " gid://shopify/ProductVariant/1 ", quantity: "2" };

test("creates a priced, stocked, published, and logged product", async ({ api, db, shopify, user }) => {
  const response = await api.post(createUrl("create_product"), { data: PRODUCT });
  const product = (await shopify.state()).products.at(-1)!;

  await expectJson(response, 200, { success: true, gid: product.id });
  expect(product).toMatchObject({ title: "Scarf", price: "30.00", stock: 7, published: true });
  expect(await db.demoActivityLog.findMany()).toMatchObject([
    { userId: user.id, action: "product_create", shopifyGid: product.id },
  ]);
});

test("creates a published and logged collection", async ({ api, db, shopify }) => {
  const response = await api.post(createUrl("create_collection"), { data: { title: "Winter" } });
  const collection = (await shopify.state()).collections.at(-1)!;

  await expectJson(response, 200, { success: true, gid: collection.id });
  expect(collection).toMatchObject({ title: "Winter", published: true });
  expect(await db.demoActivityLog.findMany()).toMatchObject([
    { action: "collection_create", shopifyGid: collection.id },
  ]);
});

test("creates a trimmed, logged customer and refreshes the count", async ({ api, db, shopify }) => {
  await expectJson(await api.get("/api/widgets/customers_count"), 200, { type: "metric", value: "1" });
  const response = await api.post(createUrl("create_customer"), { data: { ...CUSTOMER, phone: "  " } });
  const customer = (await shopify.state()).customers.at(-1)!;

  await expectJson(response, 200, { success: true, gid: customer.id });
  expect(customer).toEqual({ id: customer.id, firstName: "Alan", lastName: "Turing", email: "alan@example.com" });
  expect(await db.demoActivityLog.findMany()).toMatchObject([{ action: "customer_create", shopifyGid: customer.id }]);
  await expectJson(await api.get("/api/widgets/customers_count"), 200, { type: "metric", value: "2" });
});

test("sends an optional customer phone", async ({ api, shopify }) => {
  await api.post(createUrl("create_customer"), { data: { ...CUSTOMER, phone: " +15550001 " } });

  expect((await shopify.state()).customers.at(-1)).toMatchObject({ phone: "+15550001" });
});

test("creates guest and customer draft orders", async ({ api, db, shopify }) => {
  const lineItems = [{ variantId: "gid://shopify/ProductVariant/1", quantity: 2 }];

  const guest = await api.post(createUrl("create_order"), { data: { ...ORDER, customerId: "" } });
  const linked = await api.post(createUrl("create_order"), { data: { ...ORDER, customerId: " gid://shopify/Customer/1 " } });
  const { draftOrders } = await shopify.state();

  await expectJson(guest, 200, { success: true, gid: draftOrders[0].id });
  await expectJson(linked, 200, { success: true, gid: draftOrders[1].id });
  expect(draftOrders.map((order) => order.input)).toEqual([
    { lineItems },
    { purchasingEntity: { customerId: "gid://shopify/Customer/1" }, lineItems },
  ]);
  expect(await db.demoActivityLog.count({ where: { action: "draft_order_create" } })).toBe(2);
});

test("rejects unknown actions", async ({ api }) => {
  const expected = { error: "Unknown or not-yet-implemented action widget" };

  for (const key of ["nope", "orders_count", "edit_product", "edit_collection"]) {
    await expectJson(await api.post(createUrl(key), { data: {} }), 404, expected);
  }
});

const MISSING: [string, object | undefined, string][] = [
  ["create_product", { title: "Only" }, "price, stock"],
  ["create_collection", undefined, "title"],
  ["create_customer", { email: "a@b.c" }, "firstName, lastName"],
  ["create_order", { quantity: "" }, "variantId, quantity"],
];

for (const [key, data, fields] of MISSING) {
  test(`${key} names its missing fields`, async ({ api }) => {
    await expectJson(await api.post(createUrl(key), { data }), 400, { error: `Missing required field(s): ${fields}` });
  });
}

test("rejects invalid stock before calling Shopify", async ({ api, db, shopify }) => {
  for (const stock of ["-1", "1.5", "many"]) {
    const response = await api.post(createUrl("create_product"), { data: { ...PRODUCT, stock } });
    await expectJson(response, 400, validationFailed("Stock must be a non-negative whole number"));
  }
  expect(await shopify.calls("CreateProduct")).toHaveLength(0);
  expect(await db.demoActivityLog.count()).toBe(0);
});

test("reports invalid quantities as failed actions", async ({ api, shopify }) => {
  for (const quantity of ["-1", "1.5", "0"]) {
    const response = await api.post(createUrl("create_order"), { data: { ...ORDER, quantity } });
    await expectJson(response, 502, actionFailed("Quantity must be a positive whole number"));
  }
  expect(await shopify.calls("DraftOrderCreate")).toHaveLength(0);
});

test("a null body is a server error", async ({ api }) => {
  const response = await api.post(createUrl("create_product"), {
    headers: { "Content-Type": "application/json" },
    data: "null",
  });
  expect(response.status()).toBe(500);
});

const USER_ERRORS: [string, object, string, string][] = [
  ["create_product", PRODUCT, "CreateProduct", `Create product: ${PROBLEMS}`],
  ["create_product", PRODUCT, "UpdateVariantPrice", `Set price: ${PROBLEMS}`],
  ["create_product", PRODUCT, "SetInventoryTracked", `Enable inventory tracking: ${PROBLEMS}`],
  ["create_product", PRODUCT, "ActivateInventoryItem", `Set stock: ${PROBLEMS}`],
  ["create_product", PRODUCT, "PublishToOnlineStore", `Publish to storefront: ${PROBLEMS}`],
  ["create_collection", { title: "X" }, "CollectionCreate", `Create collection: ${PROBLEMS}`],
  ["create_collection", { title: "X" }, "PublishToOnlineStore", `Publish to storefront: ${PROBLEMS}`],
  ["create_customer", CUSTOMER, "CreateCustomer", PROBLEMS],
  ["create_order", ORDER, "DraftOrderCreate", PROBLEMS],
];

for (const [key, data, operation, message] of USER_ERRORS) {
  test(`${key} reports ${operation} user errors`, async ({ api, db, shopify }) => {
    await shopify.fail(operation, "user-error");

    await expectJson(await api.post(createUrl(key), { data }), 502, actionFailed(message));
    expect(await db.demoActivityLog.count()).toBe(0);
  });
}

const EMPTY_RESULTS: [string, object, string, string][] = [
  ["create_product", PRODUCT, "CreateProduct", "Shopify returned no product"],
  ["create_collection", { title: "X" }, "CollectionCreate", "Shopify returned no collection"],
  ["create_customer", CUSTOMER, "CreateCustomer", "Shopify returned no customer"],
  ["create_order", ORDER, "DraftOrderCreate", "Shopify returned no draft order"],
];

for (const [key, data, operation, message] of EMPTY_RESULTS) {
  test(`${key} reports an empty result`, async ({ api, shopify }) => {
    await shopify.fail(operation, "empty");
    await expectJson(await api.post(createUrl(key), { data }), 502, actionFailed(message));
  });

  testShopifyFailures(operation, (api) => api.post(createUrl(key), { data }));
}
