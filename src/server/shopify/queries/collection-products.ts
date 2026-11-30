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