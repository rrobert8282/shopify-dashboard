"use client";

import { useQueryClient, type QueryKey } from "@tanstack/react-query";

/** Returns a function that refetches everything under the given keys. */
export function useInvalidate() {
  const queryClient = useQueryClient();

  return async (...keys: QueryKey[]) => {
    await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  };
}
