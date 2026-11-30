export const GET_INVENTORY_QUANTITY_QUERY = `
  query GetInventoryQuantity($id: ID!, $locationId: ID!) {
    inventoryItem(id: $id) {
      inventoryLevel(locationId: $locationId) {
        quantities(names: ["available"]) {
          name
          quantity
        }
      }
    }
  }
`;