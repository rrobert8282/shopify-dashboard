export const WIDGET_DAY_OPTIONS = [7, 30, 90] as const;
export const WIDGET_LIMIT_OPTIONS = [3, 5, 10] as const;

export type WidgetDays = (typeof WIDGET_DAY_OPTIONS)[number];
export type WidgetLimit = (typeof WIDGET_LIMIT_OPTIONS)[number];

export interface WidgetConfig {
  days?: WidgetDays;
  limit?: WidgetLimit;
}

export const CONFIGURABLE_WIDGET_KEYS = [
  "revenue_30d",
  "recent_orders",
  "top_products",
] as const;

export type ConfigurableWidgetKey =
  (typeof CONFIGURABLE_WIDGET_KEYS)[number];

export function isConfigurableWidgetKey(
  key: string
): key is ConfigurableWidgetKey {
  return CONFIGURABLE_WIDGET_KEYS.includes(
    key as ConfigurableWidgetKey
  );
}

export function normalizeWidgetConfig(
  key: string,
  value: unknown
): WidgetConfig {
  const raw =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};

  if (key === "revenue_30d") {
    const days = Number(raw.days);

    return {
      days: WIDGET_DAY_OPTIONS.includes(days as WidgetDays)
        ? (days as WidgetDays)
        : 30,
    };
  }

  if (key === "recent_orders" || key === "top_products") {
    const limit = Number(raw.limit);

    return {
      limit: WIDGET_LIMIT_OPTIONS.includes(limit as WidgetLimit)
        ? (limit as WidgetLimit)
        : 5,
    };
  }

  return {};
}