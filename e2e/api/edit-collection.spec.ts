import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "../support/fixtures";
import { actionFailed, expectJson, PROBLEMS, testShopifyFailures } from "../support/expectations";

const URL = "/api/widgets/edit_collection";
const MEMBERS_URL = `${URL}/products`;
const COLLECTION = "gid://shopify/Collection/1";
const MUG = "gid://shopify/Product/2";
const TOTE = "gid://shopify/Product/1";

const rename = (api: APIRequestContext) => api.patch(URL, { data: { collectionId: COLLECTION, title: " Spring " } });
const remove = (api: APIRequestContext) => api.delete(URL, { data: { collectionId: COLLECTION } });
const addMug = (api: APIRequestContext) =>
  api.post(MEMBERS_URL, { data: { collectionId: COLLECTION, productId: MUG } });
const removeTote = (api: APIRequestContext) =>
  api.delete(MEMBERS_URL, { data: { collectionId: COLLECTION, productId: TOTE } });

test("renames with a trimmed title without republishing", async ({ api, shopify }) => {
  await expectJson(await rename(api), 200, { success: true, gid: COLLECTION });
  expect((await shopify.state()).collections[0].title).toBe("Spring");
  expect(await shopify.calls("PublishToOnlineStore")).toHaveLength(0);
});

test("deletes a collection and its log", async ({ api, db, shopify }) => {
  await db.demoActivityLog.create({ data: { action: "collection_create", shopifyGid: COLLECTION } });

  await expectJson(await remove(api), 200, { success: true });
  expect((await shopify.state()).collections).toEqual([]);
  expect(await db.demoActivityLog.count()).toBe(0);
});

test("adds and removes members", async ({ api, shopify }) => {
  await expectJson(await addMug(api), 200, { success: true });
  expect((await shopify.state()).collections[0].productIds).toEqual([TOTE, MUG]);

  await expectJson(await removeTote(api), 200, { success: true, jobId: "gid://shopify/Job/1", done: false });
  expect((await shopify.state()).collections[0].productIds).toEqual([MUG]);
});

test("rename validates its fields", async ({ api }) => {
  const expected = { error: "Missing required fields" };

  await expectJson(await api.patch(URL, { data: { collectionId: COLLECTION, title: "  " } }), 400, expected);
  await expectJson(await api.patch(URL, { data: { collectionId: 1, title: "X" } }), 400, expected);
  await expectJson(await api.patch(URL), 400, expected);
});

test("delete validates its id", async ({ api }) => {
  const expected = { error: "Missing collectionId" };

  await expectJson(await api.delete(URL, { data: { collectionId: "" } }), 400, expected);
  await expectJson(await api.delete(URL, { data: { collectionId: 1 } }), 400, expected);
});

for (const method of ["POST", "DELETE"]) {
  test(`${method} members validates its ids`, async ({ api }) => {
    for (const data of [{}, { collectionId: COLLECTION }, { collectionId: "", productId: MUG }, { collectionId: 1, productId: MUG }]) {
      await expectJson(await api.fetch(MEMBERS_URL, { method, data }), 400, {
        error: "Missing collectionId or productId",
      });
    }
  });
}

test("a null body is a server error", async ({ api }) => {
  const request = { headers: { "Content-Type": "application/json" }, data: "null" };

  expect((await api.patch(URL, request)).status()).toBe(500);
  expect((await api.delete(URL, request)).status()).toBe(500);
  expect((await api.post(MEMBERS_URL, request)).status()).toBe(500);
  expect((await api.delete(MEMBERS_URL, request)).status()).toBe(500);
});

const OPERATIONS: [string, typeof rename, string][] = [
  ["UpdateCollection", rename, "Shopify returned no collection"],
  ["DeleteCollection", remove, "Shopify returned no deleted collection"],
  ["AddProductsToCollection", addMug, "Shopify returned no collection"],
  ["RemoveProductsFromCollection", removeTote, "Shopify returned no removal job"],
];

for (const [operation, send, emptyMessage] of OPERATIONS) {
  test(`${operation} reports user errors and empty results`, async ({ api, shopify }) => {
    await shopify.fail(operation, "user-error");
    await expectJson(await send(api), 502, actionFailed(PROBLEMS));

    await shopify.fail(operation, "empty");
    await expectJson(await send(api), 502, actionFailed(emptyMessage));
  });

  testShopifyFailures(operation, send);
}

test("a failed delete keeps the log", async ({ api, db, shopify }) => {
  await db.demoActivityLog.create({ data: { action: "collection_create", shopifyGid: COLLECTION } });
  await shopify.fail("DeleteCollection", "user-error");
  await remove(api);

  expect(await db.demoActivityLog.count()).toBe(1);
});
