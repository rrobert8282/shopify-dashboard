import type { WidgetData } from "@/lib/widgets/widget-data";

interface RecentOrdersResponse {
  orders: {
    edges: Array<{
      node: {
        name: string;
        totalPriceSet: {
          shopMoney: { amount: string; currencyCode: string };
        };
      };
    }>;
  };
}

export function transformRecentOrders(raw: unknown): WidgetData {
  const data = raw as RecentOrdersResponse;
  return {
    type: "list",
    rows: data.orders.edges.map(({ node }) => ({
      label: node.name,
      value: `$${Number(node.totalPriceSet.shopMoney.amount).toFixed(2)}`,
    })),
  };
}