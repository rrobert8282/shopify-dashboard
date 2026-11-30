import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { shopifyGraphQL } from "@/server/shopify/client";
import { mapShopifyErrorToResponse } from "@/server/http/shopify-error-response";
import { isShopifyApiError } from "@/server/shopify/errors";
import { invalidateWidgetCache } from "@/server/widgets/cache";
import { updateProductFull } from "@/server/services/products";
import { DELETE_PRODUCT_MUTATION } from "@/server/shopify/mutations/delete-product";
import { checkRateLimit } from "@/server/rate-limit";
import { ActionValidationError } from "@/server/action-errors";

interface DeleteProductResponse {
  productDelete: {
    deletedProductId: string | null;
    userErrors: { field: string[]; message: string }[];
  };
}

export async function PATCH(req: NextRequest) {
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

  const body = await req.json().catch(() => ({}));
  const { productId, variantId, inventoryItemId, title, price, stock } = body;

  if (!productId || !variantId || !inventoryItemId || !title || !price || stock === undefined) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  try {
    const gid = await updateProductFull(
      productId,
      variantId,
      inventoryItemId,
      { title, price, stock }
    );
    invalidateWidgetCache(["top_products"]);
    return NextResponse.json({ success: true, gid });
  } catch (error) {
    if (error instanceof ActionValidationError) {
      return NextResponse.json(
        {
          error: error.message,
          code: "ACTION_VALIDATION",
          retryable: false,
        },
        { status: 400 }
      );
    }

    console.error("Update product failed:", error);

    if (isShopifyApiError(error)) {
      return NextResponse.json(
        {
          error: error.message,
          code: "ACTION_VALIDATION",
          retryable: false,
        },
        { status: 400 }
      );
    }

    if (isShopifyApiError(error)) {
      const mapped = mapShopifyErrorToResponse(error);

      return NextResponse.json(mapped.body, {
        status: mapped.status,
      });
    }

    const message =
      error instanceof Error
        ? error.message
        : "Failed to update product";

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

  const { productId } = await req.json().catch(() => ({}));
  if (!productId) {
    return NextResponse.json({ error: "Missing productId" }, { status: 400 });
  }

  try {
    const raw = await shopifyGraphQL<DeleteProductResponse>(DELETE_PRODUCT_MUTATION, {
      input: { id: productId },
    });
    if (raw.productDelete.userErrors.length > 0) {
      throw new Error(raw.productDelete.userErrors.map((e) => e.message).join(", "));
    }

    invalidateWidgetCache(["top_products"]);

    await prisma.demoActivityLog.deleteMany({ where: { shopifyGid: productId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete product failed:", error);

    if (isShopifyApiError(error)) {
      const mapped = mapShopifyErrorToResponse(error);

      return NextResponse.json(mapped.body, {
        status: mapped.status,
      });
    }

    const message =
      error instanceof Error
        ? error.message
        : "Failed to delete product";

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