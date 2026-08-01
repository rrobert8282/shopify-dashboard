import type { WidgetData } from "@/lib/widgets/mock-data";

interface TopProductsResponse {
  orders: {
    nodes: Array<{
      lineItems: {
        nodes: Array<{
          quantity: number;
          product: {
            id: string;
            title: string;
          } | null;
        }>;
        pageInfo: {
          hasNextPage: boolean;
        };
      };
    }>;
    pageInfo: {
      hasNextPage: boolean;
    };
  };
}

export function transformTopProducts(raw: unknown): WidgetData {
  const data = raw as TopProductsResponse;
  const totals = new Map<string, { title: string; quantity: number }>();

  for (const order of data.orders.nodes) {
    for (const lineItem of order.lineItems.nodes) {
      if (!lineItem.product) {
        continue;
      }

      const current = totals.get(lineItem.product.id);
      totals.set(lineItem.product.id, {
        title: lineItem.product.title,
        quantity: (current?.quantity ?? 0) + lineItem.quantity,
      });
    }
  }

  const rows = Array.from(totals.values())
    .sort(
      (a, b) =>
        b.quantity - a.quantity || a.title.localeCompare(b.title),
    )
    .slice(0, 5)
    .map(({ title, quantity }) => ({
      label: title,
      value: `${quantity} sold`,
    }));

  return {
    type: "list",
    rows,
  };
}