import { beforeEach, expect, it, vi } from "vitest";
import { getWidgetData, listCollectionProducts, resetDemoData, saveWidgetConfig, updateProduct } from "./endpoints";
import { apiRequest } from "@/client/api/request";

vi.mock("@/client/api/request", () => ({ apiRequest: vi.fn() }));

const request = vi.mocked(apiRequest);

beforeEach(() => request.mockReset());

it("adds only the settings a widget has to its URL", async () => {
  await getWidgetData("orders_count", {});
  await getWidgetData("revenue_30d", { days: 7 });
  await getWidgetData("top_products", { limit: 3 });

  expect(request.mock.calls.map(([path]) => path)).toEqual([
    "/api/widgets/orders_count",
    "/api/widgets/revenue_30d?days=7",
    "/api/widgets/top_products?limit=3",
  ]);
});

it("encodes collection ids", async () => {
  request.mockResolvedValue({ products: [] });
  await listCollectionProducts("gid://shopify/Collection/1");

  expect(request.mock.calls[0][0]).toBe(
    "/api/widgets/edit_collection/products?collectionId=gid%3A%2F%2Fshopify%2FCollection%2F1"
  );
});

it("returns the config the server saved", async () => {
  request.mockResolvedValue({ saved: true, config: { days: 30 } });
  expect(await saveWidgetConfig("revenue_30d", { days: 90 })).toEqual({ days: 30 });
});

it("sends a product's ids with its new values", async () => {
  const product = { id: "p", title: "Old", variantId: "v", inventoryItemId: "i", price: "1", stock: 2 };
  await updateProduct(product, { title: "New", price: "3", stock: "4" });

  expect(request.mock.calls[0][1].body).toEqual({
    productId: "p",
    variantId: "v",
    inventoryItemId: "i",
    title: "New",
    price: "3",
    stock: "4",
  });
});

it("treats partial reset failures as an error", async () => {
  request.mockResolvedValueOnce({ errors: [] }).mockResolvedValueOnce({ errors: ["One", "Two"] });

  await expect(resetDemoData()).resolves.toBeUndefined();
  await expect(resetDemoData()).rejects.toThrow("One, Two");
});
