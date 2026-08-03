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