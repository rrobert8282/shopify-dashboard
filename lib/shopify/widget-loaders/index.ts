import { loadRevenueWidget } from "@/lib/shopify/widget-loaders/revenue";
import { loadTopProductsWidget } from "@/lib/shopify/widget-loaders/top-products";
import type { WidgetConfig } from "@/lib/widgets/config";

export type WidgetServerLoader = (
  config: WidgetConfig
) => Promise<unknown>;

const WIDGET_SERVER_LOADERS: Record<
  string,
  WidgetServerLoader
> = {
  revenue_30d: loadRevenueWidget,
  top_products: loadTopProductsWidget,
};

export function getWidgetServerLoader(
  widgetKey: string
): WidgetServerLoader | undefined {
  return WIDGET_SERVER_LOADERS[widgetKey];
}