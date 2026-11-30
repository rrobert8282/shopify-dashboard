import { ActionValidationError } from "@/server/action-errors";
import { shopifyGraphQL } from "@/server/shopify/client";
import { nodesOf, type Edges } from "@/server/shopify/edges";
import {
  ACTIVATE_INVENTORY_MUTATION,
  GET_INVENTORY_QUANTITY_QUERY,
  PRIMARY_LOCATION_QUERY,
  SET_INVENTORY_MUTATION,
  SET_INVENTORY_TRACKED_MUTATION,
} from "@/server/shopify/graphql/inventory";
import { assertNoUserErrors, type UserErrors } from "@/server/shopify/user-errors";

export function parseStock(stock: string): number {
  const quantity = Number(stock);

  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new ActionValidationError("Stock must be a non-negative whole number");
  }
  return quantity;
}

export async function trackInventory(inventoryItemId: string) {
  const { inventoryItemUpdate } = await shopifyGraphQL<{ inventoryItemUpdate: UserErrors }>(
    SET_INVENTORY_TRACKED_MUTATION,
    { id: inventoryItemId, input: { tracked: true } }
  );
  assertNoUserErrors(inventoryItemUpdate.userErrors, "Enable inventory tracking");
}

/** Sets the first stock level. Shopify refuses to activate a level twice. */
export async function activateStock(inventoryItemId: string, available: number) {
  const locationId = await getPrimaryLocationId();

  const { inventoryActivate } = await shopifyGraphQL<{ inventoryActivate: UserErrors }>(
    ACTIVATE_INVENTORY_MUTATION,
    { inventoryItemId, locationId, available, idempotencyKey: crypto.randomUUID() }
  );
  assertNoUserErrors(inventoryActivate.userErrors, "Set stock");
}

/** Changes an already active stock level using compare-and-swap. */
export async function changeStock(inventoryItemId: string, quantity: number) {
  const locationId = await getPrimaryLocationId();
  const changeFromQuantity = await getCurrentQuantity(inventoryItemId, locationId);

  const { inventorySetQuantities } = await shopifyGraphQL<{ inventorySetQuantities: UserErrors }>(
    SET_INVENTORY_MUTATION,
    {
      input: {
        reason: "correction",
        name: "available",
        quantities: [{ inventoryItemId, locationId, quantity, changeFromQuantity }],
      },
      idempotencyKey: crypto.randomUUID(),
    }
  );
  assertNoUserErrors(inventorySetQuantities.userErrors, "Set stock");
}

let cachedLocationId: string | null = null;

async function getPrimaryLocationId(): Promise<string> {
  if (cachedLocationId) return cachedLocationId;

  const { locations } = await shopifyGraphQL<{ locations: Edges<{ id: string }> }>(
    PRIMARY_LOCATION_QUERY
  );
  const locationId = nodesOf(locations)[0]?.id;
  if (!locationId) throw new Error("Store has no locations configured");

  cachedLocationId = locationId;
  return locationId;
}

async function getCurrentQuantity(inventoryItemId: string, locationId: string): Promise<number> {
  const { inventoryItem } = await shopifyGraphQL<{
    inventoryItem: {
      inventoryLevel: { quantities: { name: string; quantity: number }[] } | null;
    } | null;
  }>(GET_INVENTORY_QUANTITY_QUERY, { id: inventoryItemId, locationId });

  const available = inventoryItem?.inventoryLevel?.quantities.find(({ name }) => name === "available");
  return available?.quantity ?? 0;
}
