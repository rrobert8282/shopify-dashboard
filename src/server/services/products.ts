import { shopifyGraphQL } from "@/server/shopify/client";
import { CREATE_PRODUCT_MUTATION } from "@/server/shopify/mutations/create-product";
import { UPDATE_PRODUCT_MUTATION } from "@/server/shopify/mutations/update-product";
import { UPDATE_VARIANT_PRICE_MUTATION } from "@/server/shopify/mutations/update-variant-price";
import { SET_INVENTORY_TRACKED_MUTATION } from "@/server/shopify/mutations/set-inventory-tracked";
import { ACTIVATE_INVENTORY_MUTATION } from "@/server/shopify/mutations/activate-inventory";
import { SET_INVENTORY_MUTATION } from "@/server/shopify/mutations/set-inventory";
import { GET_INVENTORY_QUANTITY_QUERY } from "@/server/shopify/queries/get-inventory-quantity";
import { PRIMARY_LOCATION_QUERY } from "@/server/shopify/queries/get-primary-location";
import { publishToOnlineStore } from "@/server/shopify/publish";
import { ActionValidationError } from "@/server/action-errors";



interface ProductCreateResponse {
  productCreate: {
    product: {
      id: string;
      title: string;
      variants: { edges: { node: { id: string; inventoryItem: { id: string } } }[] };
    } | null;
    userErrors: { field: string[]; message: string }[];
  };
}

interface ProductUpdateResponse {
  productUpdate: {
    product: { id: string; title: string } | null;
    userErrors: { field: string[]; message: string }[];
  };
}

interface VariantPriceResponse {
  productVariantsBulkUpdate: {
    productVariants: { id: string; price: string }[];
    userErrors: { field: string[]; message: string }[];
  };
}

interface InventoryTrackedResponse {
  inventoryItemUpdate: {
    inventoryItem: { id: string; tracked: boolean } | null;
    userErrors: { message: string }[];
  };
}

interface ActivateInventoryResponse {
  inventoryActivate: {
    inventoryLevel: { id: string; quantities: { name: string; quantity: number }[] } | null;
    userErrors: { field: string[]; message: string }[];
  };
}

interface SetInventoryResponse {
  inventorySetQuantities: {
    userErrors: { field: string[]; message: string; code: string }[];
  };
}

interface InventoryQuantityResponse {
  inventoryItem: {
    inventoryLevel: {
      quantities: { name: string; quantity: number }[];
    } | null;
  } | null;
}

interface LocationResponse {
  locations: { edges: { node: { id: string } }[] };
}

function assertNoErrors(errors: { message: string }[], context: string) {
  if (errors.length > 0) {
    throw new Error(`${context}: ${errors.map((e) => e.message).join(", ")}`);
  }
}

function parseStock(stock: string): number {
  const quantity = Number(stock);

  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new ActionValidationError(
      "Stock must be a non-negative whole number"
    );
  }

  return quantity;
}

let cachedLocationId: string | null = null;

async function getPrimaryLocationId(): Promise<string> {
  if (cachedLocationId) return cachedLocationId;
  const raw = await shopifyGraphQL<LocationResponse>(PRIMARY_LOCATION_QUERY);
  const locationId = raw.locations.edges[0]?.node.id;
  if (!locationId) throw new Error("Store has no locations configured");
  cachedLocationId = locationId;
  return locationId;
}



async function getCurrentQuantity(inventoryItemId: string, locationId: string): Promise<number> {
  const raw = await shopifyGraphQL<InventoryQuantityResponse>(GET_INVENTORY_QUANTITY_QUERY, {
    id: inventoryItemId,
    locationId,
  });
  const available = raw.inventoryItem?.inventoryLevel?.quantities.find((q) => q.name === "available");
  return available?.quantity ?? 0;
}

export interface ProductInput {
  title: string;
  price: string;
  stock: string;
}

/** Create a product, then set its default variant's price and stock. */
export async function createProductFull(
  input: ProductInput
): Promise<string> {
  const stock = parseStock(input.stock);

  const createRaw =
    await shopifyGraphQL<ProductCreateResponse>(
      CREATE_PRODUCT_MUTATION,
      {
        input: { title: input.title },
      }
    );

  assertNoErrors(createRaw.productCreate.userErrors, "Create product");
  const product = createRaw.productCreate.product;
  if (!product) throw new Error("Shopify returned no product");

  const variant = product.variants.edges[0]?.node;
  if (!variant) throw new Error("Created product has no default variant");

  await setPrice(product.id, variant.id, input.price);
  await ensureTracked(variant.inventoryItem.id);

  // First-time activation — this specific product/location combo has
  // never had an InventoryLevel record before.
  const locationId = await getPrimaryLocationId();
  const activateRaw = await shopifyGraphQL<ActivateInventoryResponse>(ACTIVATE_INVENTORY_MUTATION, {
    inventoryItemId: variant.inventoryItem.id,
    locationId,
    available: stock,
    idempotencyKey: crypto.randomUUID(),
  });
  assertNoErrors(activateRaw.inventoryActivate.userErrors, "Set stock");

  await publishToOnlineStore(product.id);

  return product.id;
}

/** Update an existing product's title, price, and stock. */
export async function updateProductFull(
  productId: string,
  variantId: string,
  inventoryItemId: string,
  input: ProductInput
): Promise<string> {
  const stock = parseStock(input.stock);

  const updateRaw =
    await shopifyGraphQL<ProductUpdateResponse>(
      UPDATE_PRODUCT_MUTATION,
      {
        input: { id: productId, title: input.title },
      }
    );
  assertNoErrors(updateRaw.productUpdate.userErrors, "Update product");

  await setPrice(productId, variantId, input.price);
  await ensureTracked(inventoryItemId);

  // Already active — use the compare-and-swap mutation instead of
  // inventoryActivate (which refuses to run twice on the same level).
  const locationId = await getPrimaryLocationId();
  const changeFromQuantity = await getCurrentQuantity(inventoryItemId, locationId);
  const setRaw = await shopifyGraphQL<SetInventoryResponse>(SET_INVENTORY_MUTATION, {
    input: {
      reason: "correction",
      name: "available",
      quantities: [{ inventoryItemId, locationId, quantity: stock, changeFromQuantity }],
    },
    idempotencyKey: crypto.randomUUID(),
  });
  assertNoErrors(setRaw.inventorySetQuantities.userErrors, "Set stock");

  return productId;
}

async function setPrice(productId: string, variantId: string, price: string) {
  const priceRaw = await shopifyGraphQL<VariantPriceResponse>(UPDATE_VARIANT_PRICE_MUTATION, {
    productId,
    variants: [{ id: variantId, price }],
  });
  assertNoErrors(priceRaw.productVariantsBulkUpdate.userErrors, "Set price");
}

async function ensureTracked(inventoryItemId: string) {
  const trackedRaw = await shopifyGraphQL<InventoryTrackedResponse>(SET_INVENTORY_TRACKED_MUTATION, {
    id: inventoryItemId,
    input: { tracked: true },
  });
  assertNoErrors(trackedRaw.inventoryItemUpdate.userErrors, "Enable inventory tracking");
}
