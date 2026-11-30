import { shopifyGraphQL } from "@/server/shopify/client";
import { ShopifyUnknownError } from "@/server/shopify/errors";
import {
  TOP_PRODUCTS_LINE_ITEMS_PAGE_QUERY,
  TOP_PRODUCTS_ORDERS_PAGE_QUERY,
} from "@/server/shopify/graphql/orders";
import { paginate, type Page } from "@/server/shopify/paginate";
import type { WidgetConfig } from "@/shared/widgets/config";
import type { WidgetData } from "@/shared/widgets/data";

interface LineItem {
  quantity: number;
  product: { id: string; title: string } | null;
}

interface Order {
  id: string;
  lineItems: Page<LineItem>;
}

export const MAX_TOP_PRODUCT_ORDER_PAGES = 100;
export const MAX_LINE_ITEM_PAGES_PER_ORDER = 100;

function orderPages(maxPages: number) {
  return paginate("Top-products orders", maxPages, async (after) => {
    const { orders } = await shopifyGraphQL<{ orders: Page<Order> }>(TOP_PRODUCTS_ORDERS_PAGE_QUERY, { after });
    return orders;
  });
}

/** The first page of line items arrives with the order itself. */
function lineItemPages({ id, lineItems }: Order, maxPages: number) {
  return paginate(`Line items of ${id}`, maxPages, async (after) => {
    if (after === null) return lineItems;

    const { order } = await shopifyGraphQL<{ order: Order | null }>(TOP_PRODUCTS_LINE_ITEMS_PAGE_QUERY, {
      orderId: id,
      after,
    });
    if (!order) throw new ShopifyUnknownError(`Shopify returned no order for ${id}`);
    return order.lineItems;
  });
}

export async function loadTopProductsWidget(
  { limit = 5 }: WidgetConfig,
  {
    maxOrderPages = MAX_TOP_PRODUCT_ORDER_PAGES,
    maxLineItemPagesPerOrder = MAX_LINE_ITEM_PAGES_PER_ORDER,
  } = {}
): Promise<WidgetData> {
  const totals = new Map<string, { title: string; quantity: number }>();

  for await (const order of orderPages(maxOrderPages)) {
    for await (const { product, quantity } of lineItemPages(order, maxLineItemPagesPerOrder)) {
      if (!product) continue;

      const previous = totals.get(product.id)?.quantity ?? 0;
      totals.set(product.id, { title: product.title, quantity: previous + quantity });
    }
  }

  const ranked = [...totals.values()].sort(
    (a, b) => b.quantity - a.quantity || a.title.localeCompare(b.title)
  );

  return {
    type: "list",
    rows: ranked.slice(0, limit).map(({ title, quantity }) => ({ label: title, value: `${quantity} sold` })),
  };
}
