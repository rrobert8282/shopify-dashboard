import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { shopifyGraphQL } from "@/lib/shopify/client";
import { LIST_CUSTOMERS_QUERY } from "@/lib/shopify/queries/list-customers";

interface ListCustomersResponse {
  customers: {
    edges: {
      node: {
        id: string;
        displayName: string;
        defaultEmailAddress: {
          emailAddress: string;
        } | null;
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
    const raw = await shopifyGraphQL<ListCustomersResponse>(
      LIST_CUSTOMERS_QUERY
    );

    const customers = raw.customers.edges.map(({ node }) => ({
      id: node.id,
      displayName: node.displayName,
      email: node.defaultEmailAddress?.emailAddress ?? null,
    }));

    return NextResponse.json({ customers });
  } catch (err) {
    console.error("Failed to list customers:", err);

    return NextResponse.json(
      { error: "Failed to load customers" },
      { status: 502 }
    );
  }
}