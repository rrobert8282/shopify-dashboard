import { shopifyGraphQL } from "@/server/shopify/client";
import { buildRecentOrdersQuery } from "@/server/shopify/queries/recent-orders";
import type { WidgetConfig } from "@/shared/widgets/config";
import type { WidgetData } from "@/shared/widgets/data";

interface RecentOrdersResponse {
  orders: {
    edges: {
      node: { name: string; totalPriceSet: { shopMoney: { amount: string } } };
    }[];
  };
}

export async function loadRecentOrders(config: WidgetConfig): Promise<WidgetData> {
  const { orders } = await shopifyGraphQL<RecentOrdersResponse>(buildRecentOrdersQuery(config.limit));

  return {
    type: "list",
    rows: orders.edges.map(({ node }) => ({
      label: node.name,
      value: `$${Number(node.totalPriceSet.shopMoney.amount).toFixed(2)}`,
    })),
  };
}
