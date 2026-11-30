export const LIST_CUSTOMERS_QUERY = `
  query ListCustomers {
    customers(first: 50) {
      edges {
        node {
          id
          displayName
          defaultEmailAddress {
            emailAddress
          }
        }
      }
    }
  }
`;