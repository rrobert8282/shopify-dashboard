import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { shopifyGraphQL } from "@/lib/shopify/client";
import { UPDATE_COLLECTION_MUTATION } from "@/lib/shopify/mutations/update-collection";
import { DELETE_COLLECTION_MUTATION } from "@/lib/shopify/mutations/delete-collection";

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
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update collection";

    console.error("Update collection failed:", err);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to delete collection";

    console.error("Delete collection failed:", err);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}