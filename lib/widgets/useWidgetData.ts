"use client";

import { useQuery } from "@tanstack/react-query";
import type { WidgetData } from "@/lib/widgets/mock-data";
import {
  normalizeWidgetConfig,
  type WidgetConfig,
} from "@/lib/widgets/config";

export function useWidgetData(
  key: string,
  requestedConfig: WidgetConfig = {}
) {
  const config = normalizeWidgetConfig(key, requestedConfig);
  const params = new URLSearchParams();

  if (config.days !== undefined) {
    params.set("days", String(config.days));
  }

  if (config.limit !== undefined) {
    params.set("limit", String(config.limit));
  }

  const queryString = params.toString();

  return useQuery<WidgetData>({
    queryKey: ["widget", key, config],
    queryFn: async () => {
      const url = `/api/widgets/${key}${
        queryString ? `?${queryString}` : ""
      }`;

      const res = await fetch(url);

      if (!res.ok) {
        throw new Error("Failed to load widget data");
      }

      return res.json();
    },
  });
}