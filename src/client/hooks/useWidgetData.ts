"use client";

import { useQuery } from "@tanstack/react-query";
import { getWidgetData } from "@/client/api/endpoints";
import { queryKeys } from "@/client/api/query-keys";
import type { ApiError } from "@/client/api/request";
import { normalizeWidgetConfig, type WidgetConfig } from "@/shared/widgets/config";
import type { WidgetData } from "@/shared/widgets/data";

const MAX_RETRIES = 2;

export function useWidgetData(widgetKey: string, requestedConfig: WidgetConfig) {
  const config = normalizeWidgetConfig(widgetKey, requestedConfig);

  return useQuery<WidgetData, ApiError>({
    queryKey: queryKeys.widget(widgetKey, config),
    queryFn: () => getWidgetData(widgetKey, config),
    retry: (failureCount, error) => error.retryable && failureCount < MAX_RETRIES,
  });
}
