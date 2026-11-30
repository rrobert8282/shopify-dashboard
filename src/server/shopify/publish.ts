import { shopifyGraphQL } from "@/server/shopify/client";
import { PUBLISH_TO_ONLINE_STORE_MUTATION } from "@/server/shopify/mutations/publish-to-online-store";
import { GET_PUBLICATIONS_QUERY } from "@/server/shopify/queries/get-online-store-publication";

interface PublicationsResponse {
  publications: {
    edges: {
      node: {
        id: string;
        name: string;
      };
    }[];
  };
}

interface PublishResponse {
  publishablePublish: {
    userErrors: {
      field: string[];
      message: string;
    }[];
  };
}

let cachedOnlineStorePublicationId: string | null = null;

export async function getOnlineStorePublicationId(): Promise<string> {
  if (cachedOnlineStorePublicationId) {
    return cachedOnlineStorePublicationId;
  }

  const raw = await shopifyGraphQL<PublicationsResponse>(
    GET_PUBLICATIONS_QUERY
  );

  const publication = raw.publications.edges.find(
    ({ node }) => node.name === "Online Store"
  );

  if (!publication) {
    throw new Error(
      "Store has no Online Store sales channel configured"
    );
  }

  cachedOnlineStorePublicationId = publication.node.id;
  return publication.node.id;
}

export async function publishToOnlineStore(
  resourceId: string
): Promise<void> {
  const publicationId =
    await getOnlineStorePublicationId();

  const raw = await shopifyGraphQL<PublishResponse>(
    PUBLISH_TO_ONLINE_STORE_MUTATION,
    {
      id: resourceId,
      input: [{ publicationId }],
    }
  );

  const errors = raw.publishablePublish.userErrors;

  if (errors.length > 0) {
    throw new Error(
      `Publish to storefront: ${errors
        .map((error) => error.message)
        .join(", ")}`
    );
  }
}