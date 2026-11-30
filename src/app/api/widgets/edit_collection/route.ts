import { HttpError } from "@/server/http/http-error";
import { actionRoute } from "@/server/http/routes";
import { deleteCollection, renameCollection } from "@/server/services/collections";

export const PATCH = actionRoute(
  ({ collectionId, title }) => {
    if (typeof collectionId !== "string" || typeof title !== "string" || !title.trim()) {
      throw new HttpError(400, "Missing required fields");
    }
    return { collectionId, title: title.trim() };
  },
  async ({ collectionId, title }) => ({ success: true, gid: await renameCollection(collectionId, title) })
);

export const DELETE = actionRoute(
  ({ collectionId }) => {
    if (typeof collectionId !== "string" || !collectionId) {
      throw new HttpError(400, "Missing collectionId");
    }
    return collectionId;
  },
  async (collectionId) => {
    await deleteCollection(collectionId);
    return { success: true };
  }
);
