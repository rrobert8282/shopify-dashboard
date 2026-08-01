import type { WidgetData } from "@/lib/widgets/mock-data";

interface Revenue30dResponse {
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
    };
  };
}

export function transformRevenue30d(raw: unknown): WidgetData {
  const data = raw as Revenue30dResponse;
  const total = data.orders.nodes.reduce(
    (sum, order) =>
      sum + Number(order.totalPriceSet.shopMoney.amount),
    0,
  );

  // TODO: Extend the API route to paginate when hasNextPage is true.
  // The current generic query/transform contract only receives one page.
  return {
    type: "metric",
    value: `$${total.toFixed(2)}`,
  };
}