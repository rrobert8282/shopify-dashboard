import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { shopifyGraphQL } from "@/server/shopify/client";
import { mapShopifyErrorToResponse } from "@/server/http/shopify-error-response";
import { LIST_CUSTOMERS_QUERY } from "@/server/shopify/queries/list-customers";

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
  } catch (error) {
    console.error("Failed to list customers:", error);

    const mapped = mapShopifyErrorToResponse(
      error,
      "Failed to load customers"
    );

    return NextResponse.json(mapped.body, {
      status: mapped.status,
    });
  }
}