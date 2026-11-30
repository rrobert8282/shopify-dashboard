import { shopifyGraphQL } from "@/server/shopify/client";
import { nodesOf, type Edges } from "@/server/shopify/edges";
import { GET_PUBLICATIONS_QUERY, PUBLISH_TO_ONLINE_STORE_MUTATION } from "@/server/shopify/graphql/publications";
import { assertNoUserErrors, type UserErrors } from "@/server/shopify/user-errors";

let cachedPublicationId: string | null = null;

async function getOnlineStorePublicationId(): Promise<string> {
  if (cachedPublicationId) return cachedPublicationId;

  const { publications } = await shopifyGraphQL<{ publications: Edges<{ id: string; name: string }> }>(GET_PUBLICATIONS_QUERY);
  const publication = nodesOf(publications).find(({ name }) => name === "Online Store");
  if (!publication) throw new Error("Store has no Online Store sales channel configured");

  cachedPublicationId = publication.id;
  return cachedPublicationId;
}

export async function publishToOnlineStore(resourceId: string): Promise<void> {
  const publicationId = await getOnlineStorePublicationId();

  const { publishablePublish } = await shopifyGraphQL<{ publishablePublish: UserErrors }>(
    PUBLISH_TO_ONLINE_STORE_MUTATION,
    { id: resourceId, input: [{ publicationId }] }
  );
  assertNoUserErrors(publishablePublish.userErrors, "Publish to storefront");
}
