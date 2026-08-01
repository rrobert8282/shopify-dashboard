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