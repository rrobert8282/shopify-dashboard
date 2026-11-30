import { shopifyGraphQL } from "@/server/shopify/client";
import { CUSTOMERS_COUNT_QUERY } from "@/server/shopify/queries/customers-count";
import { ORDERS_COUNT_QUERY } from "@/server/shopify/queries/orders-count";
import type { WidgetData } from "@/shared/widgets/data";

interface Count {
  count: number;
}

function metric({ count }: Count): WidgetData {
  return { type: "metric", value: String(count) };
}

export async function loadOrdersCount(): Promise<WidgetData> {
  const { ordersCount } = await shopifyGraphQL<{ ordersCount: Count }>(ORDERS_COUNT_QUERY);
  return metric(ordersCount);
}

export async function loadCustomersCount(): Promise<WidgetData> {
  const { customersCount } = await shopifyGraphQL<{ customersCount: Count }>(CUSTOMERS_COUNT_QUERY);
  return metric(customersCount);
}
