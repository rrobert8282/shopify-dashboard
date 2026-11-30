import { beforeEach, describe, expect, it, vi } from "vitest";
import { shopifyGraphQL } from "@/server/shopify/client";
import { loadRecentOrders } from "./recent-orders";

vi.mock("@/server/shopify/client", () => ({ shopifyGraphQL: vi.fn() }));

const mockedGraphQL = vi.mocked(shopifyGraphQL);

function respond(orders: [name: string, amount: string][]) {
  mockedGraphQL.mockResolvedValue({
    orders: { edges: orders.map(([name, amount]) => ({ node: { name, totalPriceSet: { shopMoney: { amount } } } })) },
  });
}

describe("loadRecentOrders", () => {
  beforeEach(() => mockedGraphQL.mockReset());

  it("formats orders in Shopify's order", async () => {
    respond([["#2", "64"], ["#1", "128.555"]]);

    expect(await loadRecentOrders({ limit: 5 })).toEqual({
      type: "list",
      rows: [{ label: "#2", value: "$64.00" }, { label: "#1", value: "$128.56" }],
    });
  });

  it("returns no rows without orders", async () => {
    respond([]);
    expect(await loadRecentOrders({})).toEqual({ type: "list", rows: [] });
  });

  it.each([[{ limit: 10 } as const, 10], [{}, 5]])("requests the configured number of orders", async (config, first) => {
    respond([]);
    await loadRecentOrders(config);

    expect(mockedGraphQL.mock.calls[0][0]).toContain(`first: ${first},`);
  });
});
