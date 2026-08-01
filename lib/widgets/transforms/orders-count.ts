import type { WidgetData } from "@/lib/widgets/mock-data";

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