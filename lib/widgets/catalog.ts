import { REVENUE_30D_QUERY } from "@/lib/shopify/queries/revenue-30d";
import { ORDERS_COUNT_QUERY } from "@/lib/shopify/queries/orders-count";
import { CUSTOMERS_COUNT_QUERY } from "@/lib/shopify/queries/customers-count";
import { TOP_PRODUCTS_QUERY } from "@/lib/shopify/queries/top-products";
import { RECENT_ORDERS_QUERY } from "@/lib/shopify/queries/recent-orders";

import { transformRevenue30d } from "@/lib/widgets/transforms/revenue-30d";
import { transformOrdersCount } from "@/lib/widgets/transforms/orders-count";
import { transformCustomersCount } from "@/lib/widgets/transforms/customers-count";
import { transformTopProducts } from "@/lib/widgets/transforms/top-products";
import { transformRecentOrders } from "@/lib/widgets/transforms/recent-orders";

export type WidgetCategory = "metric" | "list" | "chart" | "action";

export interface WidgetDefinition {
  key: string;
  title: string;
  category: WidgetCategory;
  description?: string;
  query?: string;
  transform?: (raw: unknown) => unknown;
}

export const WIDGET_CATALOG: WidgetDefinition[] = [
  {
    key: "revenue_30d",
    title: "Revenue (30d)",
    category: "metric",
    query: REVENUE_30D_QUERY,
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
    query: TOP_PRODUCTS_QUERY,
    transform: transformTopProducts,
  },
  {
    key: "recent_orders",
    title: "Recent orders",
    category: "list",
    query: RECENT_ORDERS_QUERY,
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