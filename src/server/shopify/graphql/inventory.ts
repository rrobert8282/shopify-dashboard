export const PRIMARY_LOCATION_QUERY = `
  query PrimaryLocation {
    locations(first: 1) {
      edges {
        node {
          id
        }
      }
    }
  }
`;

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

// Note: arguments are top-level on the mutation call, NOT wrapped in
// an "input" object — confirmed against current Shopify docs.
export const ACTIVATE_INVENTORY_MUTATION = `
  mutation ActivateInventoryItem($inventoryItemId: ID!, $locationId: ID!, $available: Int!, $idempotencyKey: String!) {
    inventoryActivate(inventoryItemId: $inventoryItemId, locationId: $locationId, available: $available) @idempotent(key: $idempotencyKey) {
      inventoryLevel {
        id
        quantities(names: ["available"]) {
          name
          quantity
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export const SET_INVENTORY_MUTATION = `
  mutation SetInventoryQuantities($input: InventorySetQuantitiesInput!, $idempotencyKey: String!) {
    inventorySetQuantities(input: $input) @idempotent(key: $idempotencyKey) {
      userErrors {
        field
        message
        code
      }
    }
  }
`;
