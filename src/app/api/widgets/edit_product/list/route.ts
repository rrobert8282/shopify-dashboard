import { loadFromShopify, userRoute } from "@/server/http/routes";
import { listProducts } from "@/server/services/products";

export const GET = userRoute(async () => ({
  products: await loadFromShopify("Failed to load products", listProducts),
}));
