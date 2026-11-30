import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { shopifyGraphQL } from "@/server/shopify/client";
import { mapShopifyErrorToResponse } from "@/server/http/shopify-error-response";
import { LIST_PRODUCTS_QUERY } from "@/server/shopify/queries/list-products";

interface ListProductsResponse {
  products: {
    edges: {
      node: {
        id: string;
        title: string;
        variants: {
          edges: {
            node: {
              id: string;
              price: string;
              inventoryQuantity: number;
              inventoryItem: { id: string };
            };
          }[];
        };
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
    const raw = await shopifyGraphQL<ListProductsResponse>(LIST_PRODUCTS_QUERY);

    const products = raw.products.edges
      .map(({ node }) => {
        const variant = node.variants.edges[0]?.node;
        if (!variant) return null;
        return {
          id: node.id,
          title: node.title,
          variantId: variant.id,
          inventoryItemId: variant.inventoryItem.id,
          price: variant.price,
          stock: variant.inventoryQuantity,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    return NextResponse.json({ products });
  } catch (error) {
    console.error("Failed to list products:", error);

    const mapped = mapShopifyErrorToResponse(
      error,
      "Failed to load products"
    );

    return NextResponse.json(mapped.body, {
      status: mapped.status,
    });
  }
}