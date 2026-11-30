import { beforeEach, describe, expect, it, vi } from "vitest";
import { shopifyGraphQL } from "@/server/shopify/client";
import { ShopifyUnknownError } from "@/server/shopify/errors";
import {
  MAX_REVENUE_PAGES,
  loadRevenueWidget,
} from "./revenue";

vi.mock("@/server/shopify/client", () => ({
  shopifyGraphQL: vi.fn(),
}));

const mockedShopifyGraphQL = vi.mocked(shopifyGraphQL);

function makePage(
  amounts: string[],
  hasNextPage = false,
  endCursor: string | null = null
) {
  return {
    orders: {
      nodes: amounts.map((amount) => ({
        totalPriceSet: {
          shopMoney: { amount },
        },
      })),
      pageInfo: {
        hasNextPage,
        endCursor,
      },
    },
  };
}

beforeEach(() => {
  mockedShopifyGraphQL.mockReset();
});

describe("loadRevenueWidget", () => {
  it("formats revenue from one page", async () => {
    mockedShopifyGraphQL.mockResolvedValue(
      makePage(["10", "5.678"])
    );

    await expect(
      loadRevenueWidget({ days: 30 })
    ).resolves.toEqual({
      type: "metric",
      value: "$15.68",
    });
  });

  it("returns zero revenue when there are no orders", async () => {
    mockedShopifyGraphQL.mockResolvedValue(makePage([]));

    await expect(
      loadRevenueWidget({ days: 30 })
    ).resolves.toEqual({
      type: "metric",
      value: "$0.00",
    });
  });

  it("sums revenue across multiple Shopify pages", async () => {
    mockedShopifyGraphQL
      .mockResolvedValueOnce(
        makePage(["10.25", "20.00"], true, "cursor-1")
      )
      .mockResolvedValueOnce(
        makePage(["4.755"], false, "cursor-2")
      );

    await expect(
      loadRevenueWidget({ days: 30 })
    ).resolves.toEqual({
      type: "metric",
      value: "$35.01",
    });

    expect(mockedShopifyGraphQL).toHaveBeenNthCalledWith(
      1,
      expect.any(String),
      expect.objectContaining({ after: null })
    );

    expect(mockedShopifyGraphQL).toHaveBeenNthCalledWith(
      2,
      expect.any(String),
      expect.objectContaining({ after: "cursor-1" })
    );
  });

  it("uses the configured date range", async () => {
    mockedShopifyGraphQL.mockResolvedValue(makePage([]));

    const now = Date.parse("2026-08-05T12:00:00.000Z");

    await loadRevenueWidget(
      { days: 7 },
      { now }
    );

    expect(mockedShopifyGraphQL).toHaveBeenCalledWith(
      expect.any(String),
      {
        after: null,
        searchQuery:
          "created_at:>='2026-07-29T12:00:00.000Z'",
      }
    );
  });

  it("rejects a next page without a cursor", async () => {
    mockedShopifyGraphQL.mockResolvedValue(
      makePage(["10.00"], true, null)
    );

    await expect(
      loadRevenueWidget({ days: 30 })
    ).rejects.toBeInstanceOf(ShopifyUnknownError);
  });

  it("stops at the pagination safety limit", async () => {
    mockedShopifyGraphQL.mockResolvedValue(
      makePage(["1.00"], true, "same-cursor")
    );

    await expect(
      loadRevenueWidget(
        { days: 30 },
        { maxPages: 2 }
      )
    ).rejects.toBeInstanceOf(ShopifyUnknownError);

    expect(mockedShopifyGraphQL).toHaveBeenCalledTimes(2);
  });

  it("uses the production safety limit by default", () => {
    expect(MAX_REVENUE_PAGES).toBe(100);
  });
});