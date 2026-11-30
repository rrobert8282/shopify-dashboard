import { ShopifyUnknownError } from "@/server/shopify/errors";

export interface Page<Node> {
  nodes: Node[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
}

/** Yields every node of a connection, refusing to read past `maxPages`. */
export async function* paginate<Node>(
  label: string,
  maxPages: number,
  fetchPage: (after: string | null) => Promise<Page<Node>>
): AsyncGenerator<Node> {
  let after: string | null = null;

  for (let page = 0; page < maxPages; page++) {
    const { nodes, pageInfo }: Page<Node> = await fetchPage(after);
    yield* nodes;

    if (!pageInfo.hasNextPage) return;
    if (!pageInfo.endCursor) {
      throw new ShopifyUnknownError(`${label}: another page was reported without an end cursor`);
    }
    after = pageInfo.endCursor;
  }

  throw new ShopifyUnknownError(`${label}: pagination exceeded the ${maxPages}-page safety limit`);
}
