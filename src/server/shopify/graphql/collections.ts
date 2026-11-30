export const LIST_COLLECTIONS_QUERY = `
  query ListCollections {
    collections(first: 50) {
      edges {
        node {
          id
          title
        }
      }
    }
  }
`;

export const COLLECTION_PRODUCTS_QUERY = `
  query CollectionProducts($id: ID!) {
    collection(id: $id) {
      id
      products(first: 50) {
        nodes {
          id
          title
        }
      }
    }
  }
`;

export const CREATE_COLLECTION_MUTATION = `
  mutation CollectionCreate($input: CollectionInput!) {
    collectionCreate(input: $input) {
      collection {
        id
        title
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export const UPDATE_COLLECTION_MUTATION = `
  mutation UpdateCollection($collection: CollectionUpdateInput!) {
    collectionUpdate(collection: $collection) {
      collection {
        id
        title
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export const DELETE_COLLECTION_MUTATION = `
  mutation DeleteCollection($input: CollectionDeleteInput!) {
    collectionDelete(input: $input) {
      deletedCollectionId
      userErrors {
        field
        message
      }
    }
  }
`;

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
