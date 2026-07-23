export const RECENT_ORDERS_QUERY = `
  query RecentOrders {
    orders(first: 5, sortKey: CREATED_AT, reverse: true) {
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