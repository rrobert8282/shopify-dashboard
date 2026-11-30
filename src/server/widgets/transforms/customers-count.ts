import type { WidgetData } from "@/shared/widgets/data";

interface CustomersCountResponse {
  customersCount: {
    count: number;
  };
}

export function transformCustomersCount(raw: unknown): WidgetData {
  const data = raw as CustomersCountResponse;
  return {
    type: "metric",
    value: String(data.customersCount.count),
  };
}