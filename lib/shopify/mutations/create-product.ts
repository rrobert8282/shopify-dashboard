// NOTE: Shopify's product mutation input type name has shifted across
// API versions in the past. If this fails, check the exact GraphQL
// error — it will name the correct input type for the API version in
// .env (SHOPIFY_API_VERSION).
export const CREATE_PRODUCT_MUTATION = `
  mutation CreateProduct($input: ProductInput!) {
    productCreate(input: $input) {
      product {
        id
        title
        variants(first: 1) {
          edges {
            node {
              id
              inventoryItem {
                id
              }
            }
          }
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;