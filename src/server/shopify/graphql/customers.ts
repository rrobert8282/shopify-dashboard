export const CUSTOMERS_COUNT_QUERY = `
  query CustomersCount {
    customersCount(limit: null) {
      count
    }
  }
`;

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

export const CREATE_CUSTOMER_MUTATION = `
  mutation CreateCustomer($input: CustomerInput!) {
    customerCreate(input: $input) {
      customer {
        id
        displayName
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export const DELETE_CUSTOMER_MUTATION = `
  mutation DeleteCustomer($input: CustomerDeleteInput!) {
    customerDelete(input: $input) {
      deletedCustomerId
      userErrors {
        field
        message
      }
    }
  }
`;
