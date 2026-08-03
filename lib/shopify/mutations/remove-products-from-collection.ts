// Supported in 2026-07 but deprecated in favor of Shopify's newer
// collectionUpdate membership model. Removal is asynchronous.
export const REMOVE_PRODUCTS_FROM_COLLECTION_MUTATION = `
  mutation RemoveProductsFromCollection($id: ID!, $productIds: [ID!]!) {
    collectionRemoveProducts(id: $id, productIds: $productIds) {
      job {
        id
        done
      }
      userErrors {
        field
        message
      }
    }
  }
`;