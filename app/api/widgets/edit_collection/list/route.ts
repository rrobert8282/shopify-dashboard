import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { shopifyGraphQL } from "@/lib/shopify/client";
import { LIST_COLLECTIONS_QUERY } from "@/lib/shopify/queries/list-collections";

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
  } catch (err) {
    console.error("Failed to list collections:", err);

    return NextResponse.json(
      { error: "Failed to load collections" },
      { status: 502 }
    );
  }
}