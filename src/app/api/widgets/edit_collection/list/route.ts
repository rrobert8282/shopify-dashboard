import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { shopifyGraphQL } from "@/server/shopify/client";
import { mapShopifyErrorToResponse } from "@/server/http/shopify-error-response";
import { LIST_COLLECTIONS_QUERY } from "@/server/shopify/queries/list-collections";

interface ListCollectionsResponse {
  collections: {
    edges: {
      node: {
        id: string;
        title: string;
      };
    }[];
  };
}

export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const raw = await shopifyGraphQL<ListCollectionsResponse>(
      LIST_COLLECTIONS_QUERY
    );

    const collections = raw.collections.edges.map(({ node }) => ({
      id: node.id,
      title: node.title,
    }));

    return NextResponse.json({ collections });
  } catch (error) {
    console.error("Failed to list collections:", error);

    const mapped = mapShopifyErrorToResponse(
      error,
      "Failed to load collections"
    );

    return NextResponse.json(mapped.body, {
      status: mapped.status,
    });
  }
}