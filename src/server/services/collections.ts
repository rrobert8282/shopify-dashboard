import { prisma } from "@/server/db";
import { shopifyGraphQL } from "@/server/shopify/client";
import { nodesOf, type Edges } from "@/server/shopify/edges";
import {
  ADD_PRODUCTS_TO_COLLECTION_MUTATION,
  COLLECTION_PRODUCTS_QUERY,
  CREATE_COLLECTION_MUTATION,
  DELETE_COLLECTION_MUTATION,
  LIST_COLLECTIONS_QUERY,
  REMOVE_PRODUCTS_FROM_COLLECTION_MUTATION,
  UPDATE_COLLECTION_MUTATION,
} from "@/server/shopify/graphql/collections";
import { publishToOnlineStore } from "@/server/shopify/publish";
import { assertNoUserErrors, type UserErrors } from "@/server/shopify/user-errors";
import type { CollectionOption, CollectionProduct } from "@/shared/shopify-options";

interface CollectionPayload extends UserErrors {
  collection: { id: string } | null;
}

interface CollectionProductsResponse {
  collection: { products: { nodes: CollectionProduct[] } } | null;
}

function collectionId({ collection, userErrors }: CollectionPayload, step?: string): string {
  assertNoUserErrors(userErrors, step);
  if (!collection) throw new Error("Shopify returned no collection");
  return collection.id;
}

export async function listCollections(): Promise<CollectionOption[]> {
  const { collections } = await shopifyGraphQL<{ collections: Edges<CollectionOption> }>(LIST_COLLECTIONS_QUERY);
  return nodesOf(collections).map(({ id, title }) => ({ id, title }));
}

/** Returns a collection's products, or null when it does not exist. */
export async function listCollectionProducts(id: string): Promise<CollectionProduct[] | null> {
  const { collection } = await shopifyGraphQL<CollectionProductsResponse>(COLLECTION_PRODUCTS_QUERY, { id });
  return collection && collection.products.nodes;
}

/** Creates a published collection. */
export async function createCollection({ title }: { title: string }): Promise<string> {
  const { collectionCreate } = await shopifyGraphQL<{ collectionCreate: CollectionPayload }>(
    CREATE_COLLECTION_MUTATION,
    { input: { title } }
  );
  const id = collectionId(collectionCreate, "Create collection");

  await publishToOnlineStore(id);
  return id;
}

export async function renameCollection(id: string, title: string): Promise<string> {
  const { collectionUpdate } = await shopifyGraphQL<{ collectionUpdate: CollectionPayload }>(
    UPDATE_COLLECTION_MUTATION,
    { collection: { id, title } }
  );
  return collectionId(collectionUpdate);
}

export async function deleteCollection(id: string): Promise<void> {
  const { collectionDelete } = await shopifyGraphQL<{
    collectionDelete: UserErrors & { deletedCollectionId: string | null };
  }>(DELETE_COLLECTION_MUTATION, { input: { id } });

  assertNoUserErrors(collectionDelete.userErrors);
  if (!collectionDelete.deletedCollectionId) throw new Error("Shopify returned no deleted collection");

  await prisma.demoActivityLog.deleteMany({ where: { shopifyGid: id } });
}

export async function addProductToCollection(id: string, productId: string): Promise<void> {
  const { collectionAddProducts } = await shopifyGraphQL<{ collectionAddProducts: CollectionPayload }>(
    ADD_PRODUCTS_TO_COLLECTION_MUTATION,
    { id, productIds: [productId] }
  );
  collectionId(collectionAddProducts);
}

/** Starts an asynchronous Shopify job that removes the product. */
export async function removeProductFromCollection(id: string, productId: string) {
  const { collectionRemoveProducts } = await shopifyGraphQL<{
    collectionRemoveProducts: UserErrors & { job: { id: string; done: boolean } | null };
  }>(REMOVE_PRODUCTS_FROM_COLLECTION_MUTATION, { id, productIds: [productId] });

  assertNoUserErrors(collectionRemoveProducts.userErrors);
  if (!collectionRemoveProducts.job) throw new Error("Shopify returned no removal job");

  return collectionRemoveProducts.job;
}
