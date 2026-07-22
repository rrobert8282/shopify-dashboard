export type WidgetCategory = "metric" | "list" | "chart" | "action";

export interface WidgetDefinition {
  key: string;
  title: string;
  category: WidgetCategory;
  description?: string;
  // Phase 4: query becomes a real GraphQL document, transform shapes
  // the response for the widget's component.
  query?: string;
  transform?: (raw: unknown) => unknown;
}

/**
 * v1 widget list from the architecture spec (section 8).
 * Query/transform/Component wired up per widget across phases 2–6.
 */
export const WIDGET_CATALOG: WidgetDefinition[] = [
  { key: "revenue_30d", title: "Revenue (30d)", category: "metric" },
  { key: "orders_count", title: "Orders", category: "metric" },
  { key: "customers_count", title: "Customers", category: "metric" },
  { key: "top_products", title: "Top products", category: "list" },
  { key: "recent_orders", title: "Recent orders", category: "list" },
  { key: "create_product", title: "Create product", category: "action" },
  { key: "create_collection", title: "Create collection", category: "action" },
  { key: "create_order", title: "Create order", category: "action" },
];

export function getWidgetDefinition(key: string): WidgetDefinition | undefined {
  return WIDGET_CATALOG.find((w) => w.key === key);
}
