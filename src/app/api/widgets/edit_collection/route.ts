import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { shopifyGraphQL } from "@/server/shopify/client";
import { mapShopifyErrorToResponse } from "@/server/http/shopify-error-response";
import { isShopifyApiError } from "@/server/shopify/errors";
import { UPDATE_COLLECTION_MUTATION } from "@/server/shopify/mutations/update-collection";
import { DELETE_COLLECTION_MUTATION } from "@/server/shopify/mutations/delete-collection";
import { checkRateLimit } from "@/server/rate-limit";


interface UpdateCollectionResponse {
  collectionUpdate: {
    collection: { id: string; title: string } | null;
    userErrors: { field: string[]; message: string }[];
  };
}

interface DeleteCollectionResponse {
  collectionDelete: {
    deletedCollectionId: string | null;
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
      {
        error:
          "Too many actions — please wait a moment and try again.",
      },
      { status: 429 }
    );
  }

  const { collectionId, title } = await req.json().catch(() => ({}));

  if (
    typeof collectionId !== "string" ||
    typeof title !== "string" ||
    !title.trim()
  ) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }

  try {
    const raw = await shopifyGraphQL<UpdateCollectionResponse>(
      UPDATE_COLLECTION_MUTATION,
      {
        collection: {
          id: collectionId,
          title: title.trim(),
        },
      }
    );

    if (raw.collectionUpdate.userErrors.length > 0) {
      throw new Error(
        raw.collectionUpdate.userErrors
          .map((error) => error.message)
          .join(", ")
      );
    }

    if (!raw.collectionUpdate.collection) {
      throw new Error("Shopify returned no collection");
    }

    return NextResponse.json({
      success: true,
      gid: raw.collectionUpdate.collection.id,
    });
  } catch (error) {
    console.error("Update collection failed:", error);

    if (isShopifyApiError(error)) {
      const mapped = mapShopifyErrorToResponse(error);

      return NextResponse.json(mapped.body, {
        status: mapped.status,
      });
    }

    const message =
      error instanceof Error
        ? error.message
        : "Failed to update collection";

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

  const { collectionId } = await req.json().catch(() => ({}));

  if (typeof collectionId !== "string" || !collectionId) {
    return NextResponse.json(
      { error: "Missing collectionId" },
      { status: 400 }
    );
  }

  try {
    const raw = await shopifyGraphQL<DeleteCollectionResponse>(
      DELETE_COLLECTION_MUTATION,
      {
        input: { id: collectionId },
      }
    );

    if (raw.collectionDelete.userErrors.length > 0) {
      throw new Error(
        raw.collectionDelete.userErrors
          .map((error) => error.message)
          .join(", ")
      );
    }

    if (!raw.collectionDelete.deletedCollectionId) {
      throw new Error("Shopify returned no deleted collection");
    }

    await prisma.demoActivityLog.deleteMany({
      where: { shopifyGid: collectionId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete collection failed:", error);

    if (isShopifyApiError(error)) {
      const mapped = mapShopifyErrorToResponse(error);

      return NextResponse.json(mapped.body, {
        status: mapped.status,
      });
    }

    const message =
      error instanceof Error
        ? error.message
        : "Failed to delete collection";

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