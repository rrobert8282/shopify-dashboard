import type { WidgetData } from "@/lib/widgets/widget-data";

interface OrdersCountResponse {
  ordersCount: {
    count: number;
  };
}

export function transformOrdersCount(raw: unknown): WidgetData {
  const data = raw as OrdersCountResponse;
  return {
    type: "metric",
    value: String(data.ordersCount.count),
  };
}