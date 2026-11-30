import { loadRevenueWidget } from "@/server/widgets/loaders/revenue";
import { loadTopProductsWidget } from "@/server/widgets/loaders/top-products";
import type { WidgetConfig } from "@/shared/widgets/config";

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