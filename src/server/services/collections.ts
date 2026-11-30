import { shopifyGraphQL } from "@/server/shopify/client";
import { nodesOf, type Edges } from "@/server/shopify/edges";
import { COLLECTION_PRODUCTS_QUERY, CREATE_COLLECTION_MUTATION, LIST_COLLECTIONS_QUERY } from "@/server/shopify/graphql/collections";
import { publishToOnlineStore } from "@/server/shopify/publish";
import { assertNoUserErrors, type UserErrors } from "@/server/shopify/user-errors";
import type { CollectionOption, CollectionProduct } from "@/shared/shopify-options";

interface CollectionCreateResponse {
  collectionCreate: UserErrors & { collection: { id: string } | null };
}

interface CollectionProductsResponse {
  collection: { products: { nodes: CollectionProduct[] } } | null;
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
  const { collectionCreate } = await shopifyGraphQL<CollectionCreateResponse>(CREATE_COLLECTION_MUTATION, {
    input: { title },
  });

  assertNoUserErrors(collectionCreate.userErrors, "Create collection");
  const collection = collectionCreate.collection;
  if (!collection) throw new Error("Shopify returned no collection");

  await publishToOnlineStore(collection.id);
  return collection.id;
}
