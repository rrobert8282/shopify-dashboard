export const LIST_PRODUCTS_QUERY = `
  query ListProducts {
    products(first: 50) {
      edges {
        node {
          id
          title
          variants(first: 1) {
            edges {
              node {
                id
                price
                inventoryQuantity
                inventoryItem {
                  id
                }
              }
            }
          }
        }
      }
    }
  }
`;