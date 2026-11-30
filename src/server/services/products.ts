import { prisma } from "@/server/db";
import { activateStock, changeStock, parseStock, trackInventory } from "@/server/services/inventory";
import { shopifyGraphQL } from "@/server/shopify/client";
import { nodesOf, type Edges } from "@/server/shopify/edges";
import {
  CREATE_PRODUCT_MUTATION,
  DELETE_PRODUCT_MUTATION,
  LIST_PRODUCTS_QUERY,
  UPDATE_PRODUCT_MUTATION,
  UPDATE_VARIANT_PRICE_MUTATION,
} from "@/server/shopify/graphql/products";
import { publishToOnlineStore } from "@/server/shopify/publish";
import { assertNoUserErrors, type UserErrors } from "@/server/shopify/user-errors";
import { invalidateWidgetCache } from "@/server/widgets/cache";
import type { ProductOption } from "@/shared/shopify-options";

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

interface CreatedProduct {
  id: string;
  variants: Edges<{ id: string; inventoryItem: { id: string } }>;
}

interface ListedProduct {
  id: string;
  title: string;
  variants: Edges<{ id: string; price: string; inventoryQuantity: number; inventoryItem: { id: string } }>;
}

/** Lists products by their first variant, skipping those without one. */
export async function listProducts(): Promise<ProductOption[]> {
  const { products } = await shopifyGraphQL<{ products: Edges<ListedProduct> }>(LIST_PRODUCTS_QUERY);

  return nodesOf(products).flatMap(({ id, title, variants }) => {
    const [variant] = nodesOf(variants);
    if (!variant) return [];

    return {
      id,
      title,
      variantId: variant.id,
      inventoryItemId: variant.inventoryItem.id,
      price: variant.price,
      stock: variant.inventoryQuantity,
    };
  });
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

  const variant = nodesOf(product.variants)[0];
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

  invalidateWidgetCache(["top_products"]);
  return productId;
}

export async function deleteProduct(id: string): Promise<void> {
  const { productDelete } = await shopifyGraphQL<{ productDelete: UserErrors }>(DELETE_PRODUCT_MUTATION, {
    input: { id },
  });
  assertNoUserErrors(productDelete.userErrors);

  invalidateWidgetCache(["top_products"]);
  await prisma.demoActivityLog.deleteMany({ where: { shopifyGid: id } });
}

async function setPrice(productId: string, variantId: string, price: string) {
  const { productVariantsBulkUpdate } = await shopifyGraphQL<{ productVariantsBulkUpdate: UserErrors }>(
    UPDATE_VARIANT_PRICE_MUTATION,
    { productId, variants: [{ id: variantId, price }] }
  );
  assertNoUserErrors(productVariantsBulkUpdate.userErrors, "Set price");
}
