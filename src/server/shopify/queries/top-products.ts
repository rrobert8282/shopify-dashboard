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