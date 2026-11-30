import { shopifyGraphQL } from "@/server/shopify/client";
import { REVENUE_PAGE_QUERY, buildRevenueSearchQuery } from "@/server/shopify/graphql/orders";
import { paginate, type Page } from "@/server/shopify/paginate";
import type { WidgetConfig } from "@/shared/widgets/config";
import type { WidgetData } from "@/shared/widgets/data";

interface RevenueResponse {
  orders: Page<{ totalPriceSet: { shopMoney: { amount: string } } }>;
}

export const MAX_REVENUE_PAGES = 100;

export async function loadRevenueWidget(
  { days = 30 }: WidgetConfig,
  { now = Date.now(), maxPages = MAX_REVENUE_PAGES } = {}
): Promise<WidgetData> {
  const searchQuery = buildRevenueSearchQuery(days, now);

  const orders = paginate("Revenue orders", maxPages, async (after) => {
    const response = await shopifyGraphQL<RevenueResponse>(REVENUE_PAGE_QUERY, { after, searchQuery });
    return response.orders;
  });

  let total = 0;
  for await (const order of orders) {
    total += Number(order.totalPriceSet.shopMoney.amount);
  }

  return { type: "metric", value: `$${total.toFixed(2)}` };
}
