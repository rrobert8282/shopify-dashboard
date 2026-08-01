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