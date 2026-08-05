import { loadRevenueWidget } from "@/lib/shopify/widget-loaders/revenue";
import type { WidgetConfig } from "@/lib/widgets/config";

export type WidgetServerLoader = (
  config: WidgetConfig
) => Promise<unknown>;

const WIDGET_SERVER_LOADERS: Record<
  string,
  WidgetServerLoader
> = {
  revenue_30d: loadRevenueWidget,
};

export function getWidgetServerLoader(
  widgetKey: string
): WidgetServerLoader | undefined {
  return WIDGET_SERVER_LOADERS[widgetKey];
}