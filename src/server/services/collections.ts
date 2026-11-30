import { shopifyGraphQL } from "@/server/shopify/client";
import { CREATE_COLLECTION_MUTATION } from "@/server/shopify/graphql/collections";
import { publishToOnlineStore } from "@/server/shopify/publish";
import { assertNoUserErrors, type UserError } from "@/server/shopify/user-errors";

interface CollectionCreateResponse {
  collectionCreate: { collection: { id: string } | null; userErrors: UserError[] };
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
