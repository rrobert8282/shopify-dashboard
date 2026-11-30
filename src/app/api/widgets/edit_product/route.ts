import { HttpError } from "@/server/http/http-error";
import { actionRoute } from "@/server/http/routes";
import { deleteProduct, updateProduct } from "@/server/services/products";

export const PATCH = actionRoute(
  (body) => {
    const { productId, variantId, inventoryItemId, title, price, stock } = body;

    if (!productId || !variantId || !inventoryItemId || !title || !price || stock === undefined) {
      throw new HttpError(400, "Missing required fields");
    }
    return { ids: { productId, variantId, inventoryItemId }, values: { title, price, stock } };
  },
  async ({ ids, values }) => ({ success: true, gid: await updateProduct(ids, values) })
);

export const DELETE = actionRoute(
  ({ productId }) => {
    if (!productId) throw new HttpError(400, "Missing productId");
    return productId;
  },
  async (productId) => {
    await deleteProduct(productId);
    return { success: true };
  }
);
