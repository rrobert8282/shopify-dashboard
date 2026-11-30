import { loadFromShopify, userRoute } from "@/server/http/routes";
import { listCollections } from "@/server/services/collections";

export const GET = userRoute(async () => ({
  collections: await loadFromShopify("Failed to load collections", listCollections),
}));
