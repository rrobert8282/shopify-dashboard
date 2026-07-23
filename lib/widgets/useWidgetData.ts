"use client";

import { useQuery } from "@tanstack/react-query";
import type { WidgetData } from "@/lib/widgets/mock-data";

export function useWidgetData(key: string) {
  return useQuery<WidgetData>({
    queryKey: ["widget", key],
    queryFn: async () => {
      const res = await fetch(`/api/widgets/${key}`);
      if (!res.ok) throw new Error("Failed to load widget data");
      return res.json();
    },
  });
}