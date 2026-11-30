import { describe, expect, it } from "vitest";
import { keysInSection, reorderSection, splitIntoColumns } from "./sections";

const LAYOUT = ["create_order", "orders_count", "top_products", "customers_count", "recent_orders"];

describe("dashboard sections", () => {
  it("selects a section's widgets in layout order and ignores unknown keys", () => {
    expect(keysInSection(["nope", ...LAYOUT], "metric")).toEqual(["orders_count", "customers_count"]);
    expect(keysInSection(LAYOUT, "list")).toEqual(["top_products", "recent_orders"]);
    expect(keysInSection([], "action")).toEqual([]);
  });

  it("reorders one section and keeps the others", () => {
    expect(reorderSection(LAYOUT, "list", ["recent_orders", "top_products"])).toEqual([
      "orders_count",
      "customers_count",
      "recent_orders",
      "top_products",
      "create_order",
    ]);
  });

  it("alternates widgets between columns", () => {
    expect(splitIntoColumns(["a", "b", "c"])).toEqual([["a", "c"], ["b"]]);
    expect(splitIntoColumns([])).toEqual([[], []]);
  });
});
