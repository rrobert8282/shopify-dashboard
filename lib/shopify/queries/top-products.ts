export const TOP_PRODUCTS_QUERY = `
  query TopProducts {
    orders(first: 25, sortKey: CREATED_AT, reverse: true) {
      nodes {
        lineItems(first: 25) {
          nodes {
            quantity
            product {
              id
              title
            }
          }
          pageInfo {
            hasNextPage
          }
        }
      }
      pageInfo {
        hasNextPage
      }
    }
  }
`;