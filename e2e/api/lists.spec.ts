import { expect, test } from "../support/fixtures";
import { expectJson, testShopifyFailures } from "../support/expectations";

const COLLECTION = "gid://shopify/Collection/1";
const membersUrl = (id: string) => `/api/widgets/edit_collection/products?collectionId=${encodeURIComponent(id)}`;

test("lists products", async ({ api }) => {
  const product = (id: number, title: string, price: string, stock: number) => ({
    id: `gid://shopify/Product/${id}`,
    variantId: `gid://shopify/ProductVariant/${id}`,
    inventoryItemId: `gid://shopify/InventoryItem/${id}`,
    title,
    price,
    stock,
  });

  await expectJson(await api.get("/api/widgets/edit_product/list"), 200, {
    products: [product(1, "Canvas tote", "20.00", 10), product(2, "Ceramic mug", "12.50", 4)],
  });
});

test("lists customers", async ({ api }) => {
  await expectJson(await api.get("/api/widgets/create_order/customers"), 200, {
    customers: [{ id: "gid://shopify/Customer/1", displayName: "Ada Lovelace", email: "ada@example.com" }],
  });
});

test("lists customers without an email", async ({ api }) => {
  await api.post("/api/widgets/create_customer/create", { data: { firstName: "No", lastName: "Mail", email: " " } });
  const { customers } = await (await api.get("/api/widgets/create_order/customers")).json();

  expect(customers[1]).toMatchObject({ displayName: "No Mail", email: null });
});

test("lists collections", async ({ api }) => {
  await expectJson(await api.get("/api/widgets/edit_collection/list"), 200, {
    collections: [{ id: COLLECTION, title: "Summer" }],
  });
});

test("lists collection members", async ({ api }) => {
  await expectJson(await api.get(membersUrl(COLLECTION)), 200, {
    products: [{ id: "gid://shopify/Product/1", title: "Canvas tote" }],
  });
});

test("rejects missing and unknown collections", async ({ api }) => {
  await expectJson(await api.get("/api/widgets/edit_collection/products"), 400, { error: "Missing collectionId" });
  await expectJson(await api.get(membersUrl("gid://shopify/Collection/404")), 404, { error: "Collection not found" });
});

testShopifyFailures("ListProducts", (api) => api.get("/api/widgets/edit_product/list"));
testShopifyFailures("ListCustomers", (api) => api.get("/api/widgets/create_order/customers"));
testShopifyFailures("ListCollections", (api) => api.get("/api/widgets/edit_collection/list"));
testShopifyFailures("CollectionProducts", (api) => api.get(membersUrl(COLLECTION)));
