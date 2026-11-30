import { shopifyGraphQL } from "@/server/shopify/client";
import { nodesOf, type Edges } from "@/server/shopify/edges";
import { buildRecentOrdersQuery } from "@/server/shopify/graphql/orders";
import type { WidgetConfig } from "@/shared/widgets/config";
import type { WidgetData } from "@/shared/widgets/data";

interface RecentOrder {
  name: string;
  totalPriceSet: { shopMoney: { amount: string } };
}

export async function loadRecentOrders(config: WidgetConfig): Promise<WidgetData> {
  const { orders } = await shopifyGraphQL<{ orders: Edges<RecentOrder> }>(buildRecentOrdersQuery(config.limit));

  return {
    type: "list",
    rows: nodesOf(orders).map(({ name, totalPriceSet }) => ({
      label: name,
      value: `$${Number(totalPriceSet.shopMoney.amount).toFixed(2)}`,
    })),
  };
}
