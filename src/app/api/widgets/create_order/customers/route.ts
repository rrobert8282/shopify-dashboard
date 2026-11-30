import { loadFromShopify, userRoute } from "@/server/http/routes";
import { listCustomers } from "@/server/services/customers";

export const GET = userRoute(async () => ({
  customers: await loadFromShopify("Failed to load customers", listCustomers),
}));
