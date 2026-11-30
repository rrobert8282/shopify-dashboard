import { ORDERS_COUNT_QUERY } from "@/server/shopify/queries/orders-count";
import { CUSTOMERS_COUNT_QUERY } from "@/server/shopify/queries/customers-count";
import { buildRecentOrdersQuery } from "@/server/shopify/queries/recent-orders";

import { transformOrdersCount } from "@/server/widgets/transforms/orders-count";
import { transformCustomersCount } from "@/server/widgets/transforms/customers-count";
import { transformRecentOrders } from "@/server/widgets/transforms/recent-orders";

import type { WidgetConfig } from "@/shared/widgets/config";
export type WidgetCategory = "metric" | "list" | "action";

export interface WidgetDefinition {
  key: string;
  title: string;
  category: WidgetCategory;
  query?: string;
  buildQuery?: (config: WidgetConfig) => string;
  transform?: (raw: unknown, config: WidgetConfig) => unknown;
}

export const WIDGET_CATALOG: WidgetDefinition[] = [
  {
    key: "revenue_30d",
    title: "Revenue",
    category: "metric",
  },
  {
    key: "orders_count",
    title: "Orders",
    category: "metric",
    query: ORDERS_COUNT_QUERY,
    transform: transformOrdersCount,
  },
  {
    key: "customers_count",
    title: "Customers",
    category: "metric",
    query: CUSTOMERS_COUNT_QUERY,
    transform: transformCustomersCount,
  },
  {
    key: "top_products",
    title: "Top products",
    category: "list",
  },
  {
    key: "recent_orders",
    title: "Recent orders",
    category: "list",
    buildQuery: (config) =>
      buildRecentOrdersQuery(config.limit ?? 5),
    transform: transformRecentOrders,
  },
  {
    key: "create_product",
    title: "Create product",
    category: "action",
  },
  {
    key: "edit_product",
    title: "Edit product",
    category: "action",
  },
  {
    key: "create_collection",
    title: "Create collection",
    category: "action",
  },
  {
    key: "edit_collection",
    title: "Edit collection",
    category: "action",
  },
  {
    key: "create_customer",
    title: "Create customer",
    category: "action",
  },
  {
    key: "create_order",
    title: "Create order",
    category: "action",
  },
];

export function getWidgetDefinition(
  key: string
): WidgetDefinition | undefined {
  return WIDGET_CATALOG.find((widget) => widget.key === key);
}