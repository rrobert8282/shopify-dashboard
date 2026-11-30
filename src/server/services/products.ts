import { ActionValidationError } from "@/server/action-errors";
import { shopifyGraphQL } from "@/server/shopify/client";
import {
  ACTIVATE_INVENTORY_MUTATION,
  GET_INVENTORY_QUANTITY_QUERY,
  PRIMARY_LOCATION_QUERY,
  SET_INVENTORY_MUTATION,
  SET_INVENTORY_TRACKED_MUTATION,
} from "@/server/shopify/graphql/inventory";
import {
  CREATE_PRODUCT_MUTATION,
  UPDATE_PRODUCT_MUTATION,
  UPDATE_VARIANT_PRICE_MUTATION,
} from "@/server/shopify/graphql/products";
import { publishToOnlineStore } from "@/server/shopify/publish";
import { assertNoUserErrors, type UserError } from "@/server/shopify/user-errors";

export interface ProductInput {
  title: string;
  price: string;
  stock: string;
}

export interface ProductIds {
  productId: string;
  variantId: string;
  inventoryItemId: string;
}

interface UserErrors {
  userErrors: UserError[];
}

interface CreatedProduct {
  id: string;
  variants: { edges: { node: { id: string; inventoryItem: { id: string } } }[] };
}

/** Creates a published product with its default variant's price and stock. */
export async function createProduct({ title, price, stock }: ProductInput): Promise<string> {
  const available = parseStock(stock);

  const { productCreate } = await shopifyGraphQL<{
    productCreate: UserErrors & { product: CreatedProduct | null };
  }>(CREATE_PRODUCT_MUTATION, { input: { title } });

  assertNoUserErrors(productCreate.userErrors, "Create product");
  const product = productCreate.product;
  if (!product) throw new Error("Shopify returned no product");

  const variant = product.variants.edges[0]?.node;
  if (!variant) throw new Error("Created product has no default variant");

  await setPrice(product.id, variant.id, price);
  await trackInventory(variant.inventoryItem.id);
  await activateStock(variant.inventoryItem.id, available);
  await publishToOnlineStore(product.id);

  return product.id;
}

/** Updates an existing product's title, price, and stock. */
export async function updateProduct(
  { productId, variantId, inventoryItemId }: ProductIds,
  { title, price, stock }: ProductInput
): Promise<string> {
  const quantity = parseStock(stock);

  const { productUpdate } = await shopifyGraphQL<{ productUpdate: UserErrors }>(UPDATE_PRODUCT_MUTATION, {
    input: { id: productId, title },
  });
  assertNoUserErrors(productUpdate.userErrors, "Update product");

  await setPrice(productId, variantId, price);
  await trackInventory(inventoryItemId);
  await changeStock(inventoryItemId, quantity);

  return productId;
}

function parseStock(stock: string): number {
  const quantity = Number(stock);

  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new ActionValidationError("Stock must be a non-negative whole number");
  }
  return quantity;
}

async function setPrice(productId: string, variantId: string, price: string) {
  const { productVariantsBulkUpdate } = await shopifyGraphQL<{ productVariantsBulkUpdate: UserErrors }>(
    UPDATE_VARIANT_PRICE_MUTATION,
    { productId, variants: [{ id: variantId, price }] }
  );
  assertNoUserErrors(productVariantsBulkUpdate.userErrors, "Set price");
}

async function trackInventory(inventoryItemId: string) {
  const { inventoryItemUpdate } = await shopifyGraphQL<{ inventoryItemUpdate: UserErrors }>(
    SET_INVENTORY_TRACKED_MUTATION,
    { id: inventoryItemId, input: { tracked: true } }
  );
  assertNoUserErrors(inventoryItemUpdate.userErrors, "Enable inventory tracking");
}

/** Sets the first stock level. Shopify refuses to activate a level twice. */
async function activateStock(inventoryItemId: string, available: number) {
  const locationId = await getPrimaryLocationId();

  const { inventoryActivate } = await shopifyGraphQL<{ inventoryActivate: UserErrors }>(
    ACTIVATE_INVENTORY_MUTATION,
    { inventoryItemId, locationId, available, idempotencyKey: crypto.randomUUID() }
  );
  assertNoUserErrors(inventoryActivate.userErrors, "Set stock");
}

/** Changes an already active stock level using compare-and-swap. */
async function changeStock(inventoryItemId: string, quantity: number) {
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

  const { locations } = await shopifyGraphQL<{ locations: { edges: { node: { id: string } }[] } }>(
    PRIMARY_LOCATION_QUERY
  );
  const locationId = locations.edges[0]?.node.id;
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
