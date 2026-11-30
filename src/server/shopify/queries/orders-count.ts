export const ORDERS_COUNT_QUERY = `
  query OrdersCount {
    ordersCount(limit: null) {
      count
    }
  }
`;