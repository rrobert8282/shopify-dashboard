import { shopifyGraphQL } from "@/server/shopify/client";
import { CREATE_COLLECTION_MUTATION } from "@/server/shopify/mutations/create-collection";
import { publishToOnlineStore } from "@/server/shopify/publish";

interface CollectionCreateResponse {
  collectionCreate: {
    collection: {
      id: string;
      title: string;
    } | null;
    userErrors: {
      field: string[];
      message: string;
    }[];
  };
}

export interface CollectionInput {
  title: string;
}

export async function createCollectionFull(
  input: CollectionInput
): Promise<string> {
  const raw = await shopifyGraphQL<CollectionCreateResponse>(
    CREATE_COLLECTION_MUTATION,
    {
      input: {
        title: input.title,
      },
    }
  );

  const errors = raw.collectionCreate.userErrors;

  if (errors.length > 0) {
    throw new Error(
      `Create collection: ${errors
        .map((error) => error.message)
        .join(", ")}`
    );
  }

  const collection = raw.collectionCreate.collection;

  if (!collection) {
    throw new Error("Shopify returned no collection");
  }

  await publishToOnlineStore(collection.id);

  return collection.id;
}