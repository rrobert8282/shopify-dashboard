export type WidgetCategory = "metric" | "list" | "action";

export interface WidgetDefinition {
  key: string;
  title: string;
  category: WidgetCategory;
}

export const WIDGET_CATALOG: WidgetDefinition[] = [
  { key: "revenue_30d", title: "Revenue", category: "metric" },
  { key: "orders_count", title: "Orders", category: "metric" },
  { key: "customers_count", title: "Customers", category: "metric" },
  { key: "top_products", title: "Top products", category: "list" },
  { key: "recent_orders", title: "Recent orders", category: "list" },
  { key: "create_product", title: "Create product", category: "action" },
  { key: "edit_product", title: "Edit product", category: "action" },
  { key: "create_collection", title: "Create collection", category: "action" },
  { key: "edit_collection", title: "Edit collection", category: "action" },
  { key: "create_customer", title: "Create customer", category: "action" },
  { key: "create_order", title: "Create order", category: "action" },
];

export function getWidgetDefinition(key: string): WidgetDefinition | undefined {
  return WIDGET_CATALOG.find((widget) => widget.key === key);
}
