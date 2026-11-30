import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { checkRateLimit } from "@/server/rate-limit";
import { shopifyGraphQL } from "@/server/shopify/client";
import { mapShopifyErrorToResponse } from "@/server/http/shopify-error-response";
import { isShopifyApiError } from "@/server/shopify/errors";
import { COLLECTION_PRODUCTS_QUERY } from "@/server/shopify/queries/collection-products";
import { ADD_PRODUCTS_TO_COLLECTION_MUTATION } from "@/server/shopify/mutations/add-products-to-collection";
import { REMOVE_PRODUCTS_FROM_COLLECTION_MUTATION } from "@/server/shopify/mutations/remove-products-from-collection";

interface CollectionProductsResponse {
  collection: {
    id: string;
    products: {
      nodes: {
        id: string;
        title: string;
      }[];
    };
  } | null;
}

interface AddProductsResponse {
  collectionAddProducts: {
    collection: { id: string } | null;
    userErrors: { field: string[]; message: string }[];
  };
}

interface RemoveProductsResponse {
  collectionRemoveProducts: {
    job: { id: string; done: boolean } | null;
    userErrors: { field: string[]; message: string }[];
  };
}

export async function GET(req: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const collectionId = req.nextUrl.searchParams.get("collectionId");

  if (!collectionId) {
    return NextResponse.json(
      { error: "Missing collectionId" },
      { status: 400 }
    );
  }

  try {
    const raw = await shopifyGraphQL<CollectionProductsResponse>(
      COLLECTION_PRODUCTS_QUERY,
      { id: collectionId }
    );

    if (!raw.collection) {
      return NextResponse.json(
        { error: "Collection not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      products: raw.collection.products.nodes,
    });
  } catch (error) {
    console.error("Failed to load collection products:", error);

    const mapped = mapShopifyErrorToResponse(
      error,
      "Failed to load collection products"
    );

    return NextResponse.json(mapped.body, {
      status: mapped.status,
    });
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allowed = await checkRateLimit(session.user.id, "action");
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many actions — please wait a moment and try again." },
      { status: 429 }
    );
  }

  const { collectionId, productId } = await req.json().catch(() => ({}));

  if (
    typeof collectionId !== "string" ||
    typeof productId !== "string" ||
    !collectionId ||
    !productId
  ) {
    return NextResponse.json(
      { error: "Missing collectionId or productId" },
      { status: 400 }
    );
  }

  try {
    const raw = await shopifyGraphQL<AddProductsResponse>(
      ADD_PRODUCTS_TO_COLLECTION_MUTATION,
      {
        id: collectionId,
        productIds: [productId],
      }
    );

    if (raw.collectionAddProducts.userErrors.length > 0) {
      throw new Error(
        raw.collectionAddProducts.userErrors
          .map((error) => error.message)
          .join(", ")
      );
    }

    if (!raw.collectionAddProducts.collection) {
      throw new Error("Shopify returned no collection");
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Add product to collection failed:", error);

    if (isShopifyApiError(error)) {
      const mapped = mapShopifyErrorToResponse(error);

      return NextResponse.json(mapped.body, {
        status: mapped.status,
      });
    }

    const message =
      error instanceof Error
        ? error.message
        : "Failed to add product to collection";

    return NextResponse.json(
      {
        error: message,
        code: "ACTION_FAILED",
        retryable: false,
      },
      { status: 502 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allowed = await checkRateLimit(session.user.id, "action");
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many actions — please wait a moment and try again." },
      { status: 429 }
    );
  }

  const { collectionId, productId } = await req.json().catch(() => ({}));

  if (
    typeof collectionId !== "string" ||
    typeof productId !== "string" ||
    !collectionId ||
    !productId
  ) {
    return NextResponse.json(
      { error: "Missing collectionId or productId" },
      { status: 400 }
    );
  }

  try {
    const raw = await shopifyGraphQL<RemoveProductsResponse>(
      REMOVE_PRODUCTS_FROM_COLLECTION_MUTATION,
      {
        id: collectionId,
        productIds: [productId],
      }
    );

    if (raw.collectionRemoveProducts.userErrors.length > 0) {
      throw new Error(
        raw.collectionRemoveProducts.userErrors
          .map((error) => error.message)
          .join(", ")
      );
    }

    if (!raw.collectionRemoveProducts.job) {
      throw new Error("Shopify returned no removal job");
    }

    return NextResponse.json({
      success: true,
      jobId: raw.collectionRemoveProducts.job.id,
      done: raw.collectionRemoveProducts.job.done,
    });
  } catch (error) {
    console.error("Remove product from collection failed:", error);

    if (isShopifyApiError(error)) {
      const mapped = mapShopifyErrorToResponse(error);

      return NextResponse.json(mapped.body, {
        status: mapped.status,
      });
    }

    const message =
      error instanceof Error
        ? error.message
        : "Failed to remove product from collection";

    return NextResponse.json(
      {
        error: message,
        code: "ACTION_FAILED",
        retryable: false,
      },
      { status: 502 }
    );
  }
}