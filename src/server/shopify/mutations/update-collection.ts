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