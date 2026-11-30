import { apiRequest } from "@/client/api/request";
import type { CollectionOption, CollectionProduct, CustomerOption, ProductOption } from "@/shared/shopify-options";
import type { WidgetConfig } from "@/shared/widgets/config";
import type { WidgetData } from "@/shared/widgets/data";
import type { SavedLayout } from "@/shared/widgets/layout";

// Layout

export function getLayout() {
  return apiRequest<SavedLayout>("/api/layout", { failureMessage: "Failed to load layout" });
}

export async function saveLayout(widgetKeys: string[]) {
  await apiRequest("/api/layout", { method: "POST", body: { widgetKeys }, failureMessage: "Failed to save layout" });
}

export async function saveWidgetConfig(widgetKey: string, config: WidgetConfig) {
  const saved = await apiRequest<{ config: WidgetConfig }>("/api/layout", {
    method: "PATCH",
    body: { widgetKey, config },
    failureMessage: "Failed to save widget settings",
  });
  return saved.config;
}

// Widgets

export function getWidgetData(widgetKey: string, config: WidgetConfig) {
  const params = new URLSearchParams();
  if (config.days !== undefined) params.set("days", String(config.days));
  if (config.limit !== undefined) params.set("limit", String(config.limit));
  const query = params.size > 0 ? `?${params}` : "";

  return apiRequest<WidgetData>(`/api/widgets/${widgetKey}${query}`, {
    failureMessage: "Failed to load widget data",
  });
}

export async function runCreateAction(widgetKey: string, values: Record<string, string>) {
  await apiRequest(`/api/widgets/${widgetKey}/create`, {
    method: "POST",
    body: values,
    failureMessage: "Failed to complete action",
  });
}

// Dropdown options

export async function listProducts() {
  const { products } = await apiRequest<{ products: ProductOption[] }>("/api/widgets/edit_product/list", {
    failureMessage: "Failed to load products",
  });
  return products;
}

export async function listCustomers() {
  const { customers } = await apiRequest<{ customers: CustomerOption[] }>("/api/widgets/create_order/customers", {
    failureMessage: "Failed to load customers",
  });
  return customers;
}

export async function listCollections() {
  const { collections } = await apiRequest<{ collections: CollectionOption[] }>("/api/widgets/edit_collection/list", {
    failureMessage: "Failed to load collections",
  });
  return collections;
}

export async function listCollectionProducts(collectionId: string) {
  const query = new URLSearchParams({ collectionId });
  const { products } = await apiRequest<{ products: CollectionProduct[] }>(
    `/api/widgets/edit_collection/products?${query}`,
    { failureMessage: "Failed to load collection products" }
  );
  return products;
}

// Editing

export async function updateProduct(
  { id, variantId, inventoryItemId }: ProductOption,
  values: { title: string; price: string; stock: string }
) {
  await apiRequest("/api/widgets/edit_product", {
    method: "PATCH",
    body: { productId: id, variantId, inventoryItemId, ...values },
    failureMessage: "Failed to save",
  });
}

export async function deleteProduct(productId: string) {
  await apiRequest("/api/widgets/edit_product", {
    method: "DELETE",
    body: { productId },
    failureMessage: "Failed to delete",
  });
}

export async function renameCollection(collectionId: string, title: string) {
  await apiRequest("/api/widgets/edit_collection", {
    method: "PATCH",
    body: { collectionId, title },
    failureMessage: "Failed to update collection",
  });
}

export async function deleteCollection(collectionId: string) {
  await apiRequest("/api/widgets/edit_collection", {
    method: "DELETE",
    body: { collectionId },
    failureMessage: "Failed to delete collection",
  });
}

export async function addProductToCollection(collectionId: string, productId: string) {
  await apiRequest("/api/widgets/edit_collection/products", {
    method: "POST",
    body: { collectionId, productId },
    failureMessage: "Failed to add product to collection",
  });
}

export async function removeProductFromCollection(collectionId: string, productId: string) {
  await apiRequest("/api/widgets/edit_collection/products", {
    method: "DELETE",
    body: { collectionId, productId },
    failureMessage: "Failed to remove product from collection",
  });
}

// Account and demo

export async function signUp(account: { name: string; email: string; password: string }) {
  await apiRequest("/api/auth/signup", { method: "POST", body: account, failureMessage: "Something went wrong" });
}

/** Deletes demo resources, treating partial failures as an error. */
export async function resetDemoData() {
  const { errors } = await apiRequest<{ errors: string[] }>("/api/admin/reset-demo-data", {
    method: "POST",
    failureMessage: "Reset failed",
  });
  if (errors.length > 0) throw new Error(errors.join(", "));
}
