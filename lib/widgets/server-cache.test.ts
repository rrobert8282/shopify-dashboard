import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  buildWidgetCacheKey,
  clearWidgetCache,
  getOrSetWidgetCache,
  invalidateWidgetCache,
} from "./server-cache";

beforeEach(() => {
  clearWidgetCache();
  vi.restoreAllMocks();
});

describe("buildWidgetCacheKey", () => {
  it("normalizes configuration before building the key", () => {
    expect(
      buildWidgetCacheKey("recent_orders", {
        limit: "3",
      })
    ).toBe(
      buildWidgetCacheKey("recent_orders", {
        limit: 3,
      })
    );
  });

  it("creates different keys for different configurations", () => {
    expect(
      buildWidgetCacheKey("recent_orders", {
        limit: 3,
      })
    ).not.toBe(
      buildWidgetCacheKey("recent_orders", {
        limit: 10,
      })
    );
  });
});

describe("getOrSetWidgetCache", () => {
  it("reuses a successful value before its TTL expires", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1_000);

    const loader = vi.fn().mockResolvedValue({
      value: "first",
    });

    const first = await getOrSetWidgetCache(
      "orders_count",
      {},
      loader
    );

    const second = await getOrSetWidgetCache(
      "orders_count",
      {},
      loader
    );

    expect(first).toEqual({ value: "first" });
    expect(second).toEqual({ value: "first" });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("loads a fresh value after the TTL expires", async () => {
    const now = vi.spyOn(Date, "now");

    const loader = vi
      .fn()
      .mockResolvedValueOnce({ value: "first" })
      .mockResolvedValueOnce({ value: "second" });

    now.mockReturnValue(1_000);

    await getOrSetWidgetCache(
      "orders_count",
      {},
      loader,
      60_000
    );

    now.mockReturnValue(61_001);

    const result = await getOrSetWidgetCache(
      "orders_count",
      {},
      loader,
      60_000
    );

    expect(result).toEqual({ value: "second" });
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("does not cache rejected loads", async () => {
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error("Shopify failed"))
      .mockResolvedValueOnce({ value: "recovered" });

    await expect(
      getOrSetWidgetCache(
        "orders_count",
        {},
        loader
      )
    ).rejects.toThrow("Shopify failed");

    const result = await getOrSetWidgetCache(
      "orders_count",
      {},
      loader
    );

    expect(result).toEqual({ value: "recovered" });
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("deduplicates simultaneous loads for the same key", async () => {
    const loader = vi.fn().mockResolvedValue({
      value: "shared",
    });

    const [first, second] = await Promise.all([
      getOrSetWidgetCache(
        "orders_count",
        {},
        loader
      ),
      getOrSetWidgetCache(
        "orders_count",
        {},
        loader
      ),
    ]);

    expect(first).toEqual({ value: "shared" });
    expect(second).toEqual({ value: "shared" });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("invalidates only the requested widget keys", async () => {
    const ordersLoader = vi
      .fn()
      .mockResolvedValue({ value: "orders" });

    const customersLoader = vi
      .fn()
      .mockResolvedValue({ value: "customers" });

    await getOrSetWidgetCache(
      "orders_count",
      {},
      ordersLoader
    );

    await getOrSetWidgetCache(
      "customers_count",
      {},
      customersLoader
    );

    invalidateWidgetCache(["orders_count"]);

    await getOrSetWidgetCache(
      "orders_count",
      {},
      ordersLoader
    );

    await getOrSetWidgetCache(
      "customers_count",
      {},
      customersLoader
    );

    expect(ordersLoader).toHaveBeenCalledTimes(2);
    expect(customersLoader).toHaveBeenCalledTimes(1);
  });
});