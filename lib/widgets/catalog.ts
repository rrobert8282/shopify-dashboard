import { RECENT_ORDERS_QUERY } from "@/lib/shopify/queries/recent-orders";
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

/**
 * v1 widget list from the architecture spec (section 8).
 * `recent_orders` is wired to Shopify — the template the rest follow.
 * The others fall back to mock data (see app/api/widgets/[key]/route.ts)
 * until they're wired the same way.
 */
export const WIDGET_CATALOG: WidgetDefinition[] = [
  { key: "revenue_30d", title: "Revenue (30d)", category: "metric" },
  { key: "orders_count", title: "Orders", category: "metric" },
  { key: "customers_count", title: "Customers", category: "metric" },
  { key: "top_products", title: "Top products", category: "list" },
  {
    key: "recent_orders",
    title: "Recent orders",
    category: "list",
    query: RECENT_ORDERS_QUERY,
    transform: transformRecentOrders,
  },
  { key: "create_product", title: "Create product", category: "action" },
  { key: "create_collection", title: "Create collection", category: "action" },
  { key: "create_order", title: "Create order", category: "action" },
];

export function getWidgetDefinition(key: string): WidgetDefinition | undefined {
  return WIDGET_CATALOG.find((w) => w.key === key);
}