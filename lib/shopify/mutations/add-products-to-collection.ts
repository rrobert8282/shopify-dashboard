// Supported in 2026-07 but deprecated in favor of Shopify's newer
// collectionUpdate membership model. Keep isolated for easy migration.
export const ADD_PRODUCTS_TO_COLLECTION_MUTATION = `
  mutation AddProductsToCollection($id: ID!, $productIds: [ID!]!) {
    collectionAddProducts(id: $id, productIds: $productIds) {
      collection {
        id
      }
      userErrors {
        field
        message
      }
    }
  }
`;