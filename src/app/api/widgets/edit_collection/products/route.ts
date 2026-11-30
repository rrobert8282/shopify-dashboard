import { HttpError } from "@/server/http/http-error";
import { actionRoute, loadFromShopify, userRoute, type RequestBody } from "@/server/http/routes";
import {
  addProductToCollection,
  listCollectionProducts,
  removeProductFromCollection,
} from "@/server/services/collections";

interface Membership {
  collectionId: string;
  productId: string;
}

function parseMembership({ collectionId, productId }: RequestBody): Membership {
  if (typeof collectionId !== "string" || typeof productId !== "string" || !collectionId || !productId) {
    throw new HttpError(400, "Missing collectionId or productId");
  }
  return { collectionId, productId };
}

export const GET = userRoute(async ({ req }) => {
  const collectionId = req.nextUrl.searchParams.get("collectionId");
  if (!collectionId) throw new HttpError(400, "Missing collectionId");

  const products = await loadFromShopify("Failed to load collection products", () =>
    listCollectionProducts(collectionId)
  );
  if (!products) throw new HttpError(404, "Collection not found");

  return { products };
});

export const POST = actionRoute(parseMembership, async ({ collectionId, productId }) => {
  await addProductToCollection(collectionId, productId);
  return { success: true };
});

export const DELETE = actionRoute(parseMembership, async ({ collectionId, productId }) => {
  const job = await removeProductFromCollection(collectionId, productId);
  return { success: true, jobId: job.id, done: job.done };
});
