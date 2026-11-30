"use client";

import { useQuery } from "@tanstack/react-query";
import { listCollectionProducts, listCollections, listCustomers, listProducts } from "@/client/api/endpoints";
import { queryKeys } from "@/client/api/query-keys";

export function useShopifyProducts() {
  return useQuery({ queryKey: queryKeys.products, queryFn: listProducts });
}

export function useShopifyCustomers() {
  return useQuery({ queryKey: queryKeys.customers, queryFn: listCustomers });
}

export function useShopifyCollections() {
  return useQuery({ queryKey: queryKeys.collections, queryFn: listCollections });
}

export function useShopifyCollectionProducts(collectionId: string) {
  return useQuery({
    queryKey: queryKeys.collectionProducts(collectionId),
    queryFn: () => listCollectionProducts(collectionId),
    enabled: Boolean(collectionId),
  });
}
