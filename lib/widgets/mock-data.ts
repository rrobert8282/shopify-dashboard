export type WidgetData =
  | { type: "metric"; value: string }
  | { type: "list"; rows: { label: string; value: string }[] };

// Phase 4 TODO: delete this file once /api/widgets/[key] returns real
// Shopify data — each widget's Component will fetch its own data via
// TanStack Query instead of reading from this static map.
export const MOCK_WIDGET_DATA: Record<string, WidgetData> = {
  revenue_30d: { type: "metric", value: "$18,420" },
  orders_count: { type: "metric", value: "312" },
  customers_count: { type: "metric", value: "204" },
  top_products: {
    type: "list",
    rows: [
      { label: "Canvas tote bag", value: "86 sold" },
      { label: "Ceramic mug", value: "61 sold" },
      { label: "Linen apron", value: "47 sold" },
    ],
  },
  recent_orders: {
    type: "list",
    rows: [
      { label: "#1042", value: "$64.00" },
      { label: "#1041", value: "$128.50" },
      { label: "#1040", value: "$22.00" },
    ],
  },
};