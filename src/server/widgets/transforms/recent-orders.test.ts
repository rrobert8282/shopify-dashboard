import { describe, it, expect } from "vitest";
import { transformRecentOrders } from "./recent-orders";

function makeRawResponse(orders: { name: string; amount: string }[]) {
  return {
    orders: {
      edges: orders.map((order) => ({
        node: {
          name: order.name,
          totalPriceSet: {
            shopMoney: { amount: order.amount, currencyCode: "USD" },
          },
        },
      })),
    },
  };
}

describe("transformRecentOrders", () => {
  it("maps a single order to a list row", () => {
    const raw = makeRawResponse([{ name: "#1001", amount: "84.85" }]);
    const result = transformRecentOrders(raw);

    expect(result).toEqual({
      type: "list",
      rows: [{ label: "#1001", value: "$84.85" }],
    });
  });

  it("preserves order across multiple orders", () => {
    const raw = makeRawResponse([
      { name: "#1001", amount: "10.00" },
      { name: "#1002", amount: "20.00" },
      { name: "#1003", amount: "30.00" },
    ]);
    const result = transformRecentOrders(raw);

    expect(result.type).toBe("list");
    if (result.type === "list") {
      expect(result.rows.map((r) => r.label)).toEqual(["#1001", "#1002", "#1003"]);
    }
  });

  it("returns an empty rows array when there are no orders", () => {
    const raw = makeRawResponse([]);
    const result = transformRecentOrders(raw);

    expect(result).toEqual({ type: "list", rows: [] });
  });

  it("formats amounts to exactly two decimal places regardless of input precision", () => {
    const raw = makeRawResponse([
      { name: "#1", amount: "100" },
      { name: "#2", amount: "9.5" },
      { name: "#3", amount: "12.999" },
    ]);
    const result = transformRecentOrders(raw);

    expect(result.type).toBe("list");
    if (result.type === "list") {
      expect(result.rows.map((r) => r.value)).toEqual(["$100.00", "$9.50", "$13.00"]);
    }
  });
});