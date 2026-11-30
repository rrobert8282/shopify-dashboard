export const SET_INVENTORY_TRACKED_MUTATION = `
  mutation SetInventoryTracked($id: ID!, $input: InventoryItemInput!) {
    inventoryItemUpdate(id: $id, input: $input) {
      inventoryItem {
        id
        tracked
      }
      userErrors {
        message
      }
    }
  }
`;