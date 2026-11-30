import { expect, it, vi } from "vitest";
import { shopifyGraphQL } from "@/server/shopify/client";
import { loadCustomersCount, loadOrdersCount } from "./counts";

vi.mock("@/server/shopify/client", () => ({ shopifyGraphQL: vi.fn() }));

it.each([0, 1, 12_345])("loads an orders count of %i", async (count) => {
  vi.mocked(shopifyGraphQL).mockResolvedValue({ ordersCount: { count } });
  expect(await loadOrdersCount()).toEqual({ type: "metric", value: String(count) });
});

it.each([0, 1, 12_345])("loads a customers count of %i", async (count) => {
  vi.mocked(shopifyGraphQL).mockResolvedValue({ customersCount: { count } });
  expect(await loadCustomersCount()).toEqual({ type: "metric", value: String(count) });
});
