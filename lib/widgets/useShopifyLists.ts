"use client";

import { useQuery } from "@tanstack/react-query";

export const SHOPIFY_PRODUCTS_QUERY_KEY = ["shopify", "products"] as const;
export const SHOPIFY_CUSTOMERS_QUERY_KEY = ["shopify", "customers"] as const;

export interface ShopifyProductOption {
  id: string;
  title: string;
  variantId: string;
  inventoryItemId: string;
  price: string;
  stock: number;
}

export interface ShopifyCustomerOption {
  id: string;
  displayName: string;
  email: string | null;
}

export function useShopifyProducts() {
  return useQuery<ShopifyProductOption[]>({
    queryKey: SHOPIFY_PRODUCTS_QUERY_KEY,
    queryFn: async () => {
      const res = await fetch("/api/widgets/edit_product/list");
      const body = await res.json();

      if (!res.ok) {
        throw new Error(body.error ?? "Failed to load products");
      }

      return body.products ?? [];
    },
  });
}

export function useShopifyCustomers() {
  return useQuery<ShopifyCustomerOption[]>({
    queryKey: SHOPIFY_CUSTOMERS_QUERY_KEY,
    queryFn: async () => {
      const res = await fetch("/api/widgets/create_order/customers");
      const body = await res.json();

      if (!res.ok) {
        throw new Error(body.error ?? "Failed to load customers");
      }

      return body.customers ?? [];
    },
  });
}