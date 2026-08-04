import { describe, it, expect } from "vitest";
import { normalizeWidgetConfig, isConfigurableWidgetKey } from "./config";

describe("isConfigurableWidgetKey", () => {
  it("returns true for the three configurable widgets", () => {
    expect(isConfigurableWidgetKey("revenue_30d")).toBe(true);
    expect(isConfigurableWidgetKey("recent_orders")).toBe(true);
    expect(isConfigurableWidgetKey("top_products")).toBe(true);
  });

  it("returns false for a non-configurable widget key", () => {
    expect(isConfigurableWidgetKey("orders_count")).toBe(false);
    expect(isConfigurableWidgetKey("create_product")).toBe(false);
  });

  it("returns false for an unknown/garbage key", () => {
    expect(isConfigurableWidgetKey("not_a_real_widget")).toBe(false);
    expect(isConfigurableWidgetKey("")).toBe(false);
  });
});

describe("normalizeWidgetConfig — revenue_30d", () => {
  it("accepts a valid days value", () => {
    expect(normalizeWidgetConfig("revenue_30d", { days: 7 })).toEqual({ days: 7 });
    expect(normalizeWidgetConfig("revenue_30d", { days: 90 })).toEqual({ days: 90 });
  });

  it("falls back to 30 for an out-of-range days value", () => {
    expect(normalizeWidgetConfig("revenue_30d", { days: 15 })).toEqual({ days: 30 });
    expect(normalizeWidgetConfig("revenue_30d", { days: 9999 })).toEqual({ days: 30 });
    expect(normalizeWidgetConfig("revenue_30d", { days: -7 })).toEqual({ days: 30 });
  });

  it("falls back to 30 when days is missing", () => {
    expect(normalizeWidgetConfig("revenue_30d", {})).toEqual({ days: 30 });
  });

  it("coerces a numeric string into a valid number", () => {
    expect(normalizeWidgetConfig("revenue_30d", { days: "7" })).toEqual({ days: 7 });
  });

  it("falls back to 30 for a non-numeric string", () => {
    expect(normalizeWidgetConfig("revenue_30d", { days: "not a number" })).toEqual({ days: 30 });
  });
});

describe("normalizeWidgetConfig — recent_orders / top_products", () => {
  it("accepts a valid limit value for both widget keys", () => {
    expect(normalizeWidgetConfig("recent_orders", { limit: 3 })).toEqual({ limit: 3 });
    expect(normalizeWidgetConfig("top_products", { limit: 10 })).toEqual({ limit: 10 });
  });

  it("falls back to 5 for an out-of-range limit value", () => {
    expect(normalizeWidgetConfig("recent_orders", { limit: 7 })).toEqual({ limit: 5 });
    expect(normalizeWidgetConfig("top_products", { limit: 1000 })).toEqual({ limit: 5 });
  });

  it("falls back to 5 when limit is missing", () => {
    expect(normalizeWidgetConfig("recent_orders", {})).toEqual({ limit: 5 });
  });
});

describe("normalizeWidgetConfig — malformed/untrusted input", () => {
  it("treats null as empty input and falls back to the default", () => {
    expect(normalizeWidgetConfig("revenue_30d", null)).toEqual({ days: 30 });
  });

  it("treats a non-object value (string) as empty input", () => {
    expect(normalizeWidgetConfig("revenue_30d", "garbage")).toEqual({ days: 30 });
  });

  it("treats a non-object value (number) as empty input", () => {
    expect(normalizeWidgetConfig("recent_orders", 42)).toEqual({ limit: 5 });
  });

  it("treats undefined as empty input", () => {
    expect(normalizeWidgetConfig("top_products", undefined)).toEqual({ limit: 5 });
  });
});

describe("normalizeWidgetConfig — unconfigurable widget key", () => {
  it("returns an empty object for a widget key with no config shape", () => {
    expect(normalizeWidgetConfig("orders_count", { days: 7 })).toEqual({});
    expect(normalizeWidgetConfig("create_product", { limit: 10 })).toEqual({});
  });
});