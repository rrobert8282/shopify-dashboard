import { shopifyGraphQL } from "@/server/shopify/client";
import { ShopifyUnknownError } from "@/server/shopify/errors";
import {
  TOP_PRODUCTS_LINE_ITEMS_PAGE_QUERY,
  TOP_PRODUCTS_ORDERS_PAGE_QUERY,
} from "@/server/shopify/queries/top-products";
import type { WidgetConfig } from "@/shared/widgets/config";
import type { WidgetData } from "@/shared/widgets/data";

interface TopProductLineItem {
  quantity: number;
  product: {
    id: string;
    title: string;
  } | null;
}

interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

interface LineItemsConnection {
  nodes: TopProductLineItem[];
  pageInfo: PageInfo;
}

interface OrdersPageResponse {
  orders: {
    nodes: Array<{
      id: string;
      lineItems: LineItemsConnection;
    }>;
    pageInfo: PageInfo;
  };
}

interface LineItemsPageResponse {
  order: {
    id: string;
    lineItems: LineItemsConnection;
  } | null;
}

interface TopProductsLoaderOptions {
  maxOrderPages?: number;
  maxLineItemPagesPerOrder?: number;
}

interface ProductTotal {
  title: string;
  quantity: number;
}

export const MAX_TOP_PRODUCT_ORDER_PAGES = 100;
export const MAX_LINE_ITEM_PAGES_PER_ORDER = 100;

function addLineItems(
  totals: Map<string, ProductTotal>,
  lineItems: TopProductLineItem[]
) {
  for (const lineItem of lineItems) {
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

async function addRemainingLineItems(
  orderId: string,
  initialPageInfo: PageInfo,
  totals: Map<string, ProductTotal>,
  maxPages: number
) {
  let pageInfo: PageInfo = initialPageInfo;
  let pagesFetched = 1;

  while (pageInfo.hasNextPage) {
    if (pagesFetched >= maxPages) {
      throw new ShopifyUnknownError(
        `Line-item pagination for ${orderId} exceeded the ${maxPages}-page safety limit`
      );
    }

    if (!pageInfo.endCursor) {
      throw new ShopifyUnknownError(
        `Shopify reported more line items for ${orderId} without an end cursor`
      );
    }

    const raw: LineItemsPageResponse =
      await shopifyGraphQL<LineItemsPageResponse>(
        TOP_PRODUCTS_LINE_ITEMS_PAGE_QUERY,
        {
          orderId,
          after: pageInfo.endCursor,
        }
      );

    if (!raw.order) {
      throw new ShopifyUnknownError(
        `Shopify returned no order for ${orderId}`
      );
    }

    addLineItems(totals, raw.order.lineItems.nodes);
    pageInfo = raw.order.lineItems.pageInfo;
    pagesFetched++;
  }
}

function formatTopProducts(
  totals: Map<string, ProductTotal>,
  limit: number
): WidgetData {
  const rows = Array.from(totals.values())
    .sort(
      (a, b) =>
        b.quantity - a.quantity ||
        a.title.localeCompare(b.title)
    )
    .slice(0, limit)
    .map(({ title, quantity }) => ({
      label: title,
      value: `${quantity} sold`,
    }));

  return {
    type: "list",
    rows,
  };
}

export async function loadTopProductsWidget(
  config: WidgetConfig,
  options: TopProductsLoaderOptions = {}
): Promise<WidgetData> {
  const limit = config.limit ?? 5;

  const maxOrderPages =
    options.maxOrderPages ?? MAX_TOP_PRODUCT_ORDER_PAGES;

  const maxLineItemPagesPerOrder =
    options.maxLineItemPagesPerOrder ??
    MAX_LINE_ITEM_PAGES_PER_ORDER;

  const totals = new Map<string, ProductTotal>();
  let after: string | null = null;

  for (let page = 0; page < maxOrderPages; page++) {
    const raw: OrdersPageResponse =
      await shopifyGraphQL<OrdersPageResponse>(
        TOP_PRODUCTS_ORDERS_PAGE_QUERY,
        { after }
      );

    for (const order of raw.orders.nodes) {
      addLineItems(totals, order.lineItems.nodes);

      await addRemainingLineItems(
        order.id,
        order.lineItems.pageInfo,
        totals,
        maxLineItemPagesPerOrder
      );
    }

    const pageInfo: PageInfo = raw.orders.pageInfo;

    if (!pageInfo.hasNextPage) {
      return formatTopProducts(totals, limit);
    }

    if (!pageInfo.endCursor) {
      throw new ShopifyUnknownError(
        "Shopify reported another orders page without an end cursor"
      );
    }

    after = pageInfo.endCursor;
  }

  throw new ShopifyUnknownError(
    `Top-products pagination exceeded the ${maxOrderPages}-page safety limit`
  );
}