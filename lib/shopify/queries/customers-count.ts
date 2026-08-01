export const CUSTOMERS_COUNT_QUERY = `
  query CustomersCount {
    customersCount(limit: null) {
      count
    }
  }
`;