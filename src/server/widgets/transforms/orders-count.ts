import type { WidgetData } from "@/shared/widgets/data";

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