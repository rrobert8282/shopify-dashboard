import type { WidgetDays, WidgetLimit } from "@/shared/widgets/config";

export const ORDERS_COUNT_QUERY = `
  query OrdersCount {
    ordersCount(limit: null) {
      count
    }
  }
`;

export function buildRecentOrdersQuery(
  limit: WidgetLimit = 5
): string {
  return `
    query RecentOrders {
      orders(first: ${limit}, sortKey: CREATED_AT, reverse: true) {
        edges {
          node {
            name
            totalPriceSet {
              shopMoney {
                amount
                currencyCode
              }
            }
          }
        }
      }
    }
  `;
}

export const REVENUE_PAGE_QUERY = `
  query RevenueByRange($after: String, $searchQuery: String!) {
    orders(
      first: 250
      after: $after
      sortKey: CREATED_AT
      reverse: true
      query: $searchQuery
    ) {
      nodes {
        totalPriceSet {
          shopMoney {
            amount
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

export function buildRevenueSearchQuery(
  days: WidgetDays = 30,
  now = Date.now()
): string {
  const rangeMs = days * 24 * 60 * 60 * 1000;
  const createdAfter = new Date(now - rangeMs).toISOString();

  return `created_at:>='${createdAfter}'`;
}

const LINE_ITEM_FIELDS = `
  nodes {
    quantity
    product {
      id
      title
    }
  }
  pageInfo {
    hasNextPage
    endCursor
  }
`;

export const TOP_PRODUCTS_ORDERS_PAGE_QUERY = `
  query TopProductOrders($after: String) {
    orders(
      first: 250
      after: $after
      sortKey: CREATED_AT
      reverse: true
    ) {
      nodes {
        id
        lineItems(first: 250) {
          ${LINE_ITEM_FIELDS}
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

export const TOP_PRODUCTS_LINE_ITEMS_PAGE_QUERY = `
  query TopProductOrderLineItems(
    $orderId: ID!
    $after: String!
  ) {
    order(id: $orderId) {
      id
      lineItems(first: 250, after: $after) {
        ${LINE_ITEM_FIELDS}
      }
    }
  }
`;

export const CREATE_ORDER_MUTATION = `
  mutation DraftOrderCreate($input: DraftOrderInput!) {
    draftOrderCreate(input: $input) {
      draftOrder {
        id
        name
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export const DELETE_DRAFT_ORDER_MUTATION = `
  mutation DeleteDraftOrder($input: DraftOrderDeleteInput!) {
    draftOrderDelete(input: $input) {
      deletedId
      userErrors {
        field
        message
      }
    }
  }
`;
