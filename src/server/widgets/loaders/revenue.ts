import { shopifyGraphQL } from "@/server/shopify/client";
import { ShopifyUnknownError } from "@/server/shopify/errors";
import {
  REVENUE_PAGE_QUERY,
  buildRevenueSearchQuery,
} from "@/server/shopify/queries/revenue-30d";
import type { WidgetConfig } from "@/shared/widgets/config";
import type { WidgetData } from "@/shared/widgets/data";

interface RevenuePageResponse {
  orders: {
    nodes: Array<{
      totalPriceSet: {
        shopMoney: {
          amount: string;
        };
      };
    }>;
    pageInfo: {
      hasNextPage: boolean;
      endCursor: string | null;
    };
  };
}

interface RevenueLoaderOptions {
  now?: number;
  maxPages?: number;
}

export const MAX_REVENUE_PAGES = 100;

export async function loadRevenueWidget(
  config: WidgetConfig,
  options: RevenueLoaderOptions = {}
): Promise<WidgetData> {
  const days = config.days ?? 30;
  const now = options.now ?? Date.now();
  const maxPages = options.maxPages ?? MAX_REVENUE_PAGES;
  const searchQuery = buildRevenueSearchQuery(days, now);

  let after: string | null = null;
  let total = 0;

  for (let page = 0; page < maxPages; page++) {
    const raw: RevenuePageResponse =
      await shopifyGraphQL<RevenuePageResponse>(
        REVENUE_PAGE_QUERY,
        {
          after,
          searchQuery,
        }
      );

    total += raw.orders.nodes.reduce<number>(
      (
        sum: number,
        order: RevenuePageResponse["orders"]["nodes"][number]
      ) =>
        sum + Number(order.totalPriceSet.shopMoney.amount),
      0
    );

    const pageInfo: RevenuePageResponse["orders"]["pageInfo"] =
      raw.orders.pageInfo;

    const hasNextPage: boolean = pageInfo.hasNextPage;
    const endCursor: string | null = pageInfo.endCursor;

    if (!hasNextPage) {
      return {
        type: "metric",
        value: `$${total.toFixed(2)}`,
      };
    }

    if (!endCursor) {
      throw new ShopifyUnknownError(
        "Shopify reported another revenue page without an end cursor"
      );
    }

    after = endCursor;
  }

  throw new ShopifyUnknownError(
    `Revenue pagination exceeded the ${maxPages}-page safety limit`
  );
}