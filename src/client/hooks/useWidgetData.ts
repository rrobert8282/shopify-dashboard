"use client";

import { useQuery } from "@tanstack/react-query";
import type { ShopifyErrorCode } from "@/shared/shopify-error-code";
import type { WidgetData } from "@/shared/widgets/data";
import {
  normalizeWidgetConfig,
  type WidgetConfig,
} from "@/shared/widgets/config";

interface WidgetErrorResponse {
  error?: string;
  code?: ShopifyErrorCode;
  retryable?: boolean;
}

export class WidgetDataError extends Error {
  constructor(
    message: string,
    public readonly code: ShopifyErrorCode,
    public readonly retryable: boolean,
    public readonly status: number
  ) {
    super(message);
    this.name = "WidgetDataError";
  }
}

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

  return useQuery<WidgetData, WidgetDataError>({
    queryKey: ["widget", key, config],
    queryFn: async () => {
      const url = `/api/widgets/${key}${
        queryString ? `?${queryString}` : ""
      }`;

      const response = await fetch(url);

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | WidgetErrorResponse
          | null;

        throw new WidgetDataError(
          body?.error ?? "Failed to load widget data",
          body?.code ?? "SHOPIFY_UNKNOWN",
          body?.retryable ?? false,
          response.status
        );
      }

      return response.json() as Promise<WidgetData>;
    },
    retry: (failureCount, error) =>
      error.retryable && failureCount < 2,
  });
}