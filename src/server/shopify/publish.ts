import { shopifyGraphQL } from "@/server/shopify/client";
import { GET_PUBLICATIONS_QUERY, PUBLISH_TO_ONLINE_STORE_MUTATION } from "@/server/shopify/graphql/publications";
import { assertNoUserErrors, type UserError } from "@/server/shopify/user-errors";

interface PublicationsResponse {
  publications: { edges: { node: { id: string; name: string } }[] };
}

let cachedPublicationId: string | null = null;

async function getOnlineStorePublicationId(): Promise<string> {
  if (cachedPublicationId) return cachedPublicationId;

  const { publications } = await shopifyGraphQL<PublicationsResponse>(GET_PUBLICATIONS_QUERY);
  const publication = publications.edges.find(({ node }) => node.name === "Online Store");
  if (!publication) throw new Error("Store has no Online Store sales channel configured");

  cachedPublicationId = publication.node.id;
  return cachedPublicationId;
}

export async function publishToOnlineStore(resourceId: string): Promise<void> {
  const publicationId = await getOnlineStorePublicationId();

  const { publishablePublish } = await shopifyGraphQL<{ publishablePublish: { userErrors: UserError[] } }>(
    PUBLISH_TO_ONLINE_STORE_MUTATION,
    { id: resourceId, input: [{ publicationId }] }
  );
  assertNoUserErrors(publishablePublish.userErrors, "Publish to storefront");
}
