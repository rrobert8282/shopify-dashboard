import { buildRevenueQuery } from "@/lib/shopify/queries/revenue-30d";
import { ORDERS_COUNT_QUERY } from "@/lib/shopify/queries/orders-count";
import { CUSTOMERS_COUNT_QUERY } from "@/lib/shopify/queries/customers-count";
import { TOP_PRODUCTS_QUERY } from "@/lib/shopify/queries/top-products";
import { buildRecentOrdersQuery } from "@/lib/shopify/queries/recent-orders";

import { transformRevenue30d } from "@/lib/widgets/transforms/revenue-30d";
import { transformOrdersCount } from "@/lib/widgets/transforms/orders-count";
import { transformCustomersCount } from "@/lib/widgets/transforms/customers-count";
import { transformTopProducts } from "@/lib/widgets/transforms/top-products";
import { transformRecentOrders } from "@/lib/widgets/transforms/recent-orders";

import type { WidgetConfig } from "@/lib/widgets/config";

export type WidgetCategory = "metric" | "list" | "chart" | "action";

export interface WidgetDefinition {
  key: string;
  title: string;
  category: WidgetCategory;
  description?: string;
  defaultConfig?: WidgetConfig;
  query?: string;
  buildQuery?: (config: WidgetConfig) => string;
  transform?: (raw: unknown, config: WidgetConfig) => unknown;
}

export const WIDGET_CATALOG: WidgetDefinition[] = [
  {
    key: "revenue_30d",
    title: "Revenue",
    category: "metric",
    defaultConfig: { days: 30 },
    buildQuery: (config) =>
      buildRevenueQuery(config.days ?? 30),
    transform: transformRevenue30d,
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
    defaultConfig: { limit: 5 },
    query: TOP_PRODUCTS_QUERY,
    transform: transformTopProducts,
  },
  {
    key: "recent_orders",
    title: "Recent orders",
    category: "list",
    defaultConfig: { limit: 5 },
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