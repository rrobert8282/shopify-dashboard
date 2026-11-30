import { loadCustomersCount, loadOrdersCount } from "@/server/widgets/loaders/counts";
import { loadRecentOrders } from "@/server/widgets/loaders/recent-orders";
import { loadRevenueWidget } from "@/server/widgets/loaders/revenue";
import { loadTopProductsWidget } from "@/server/widgets/loaders/top-products";
import type { WidgetConfig } from "@/shared/widgets/config";
import type { WidgetData } from "@/shared/widgets/data";

type WidgetLoader = (config: WidgetConfig) => Promise<WidgetData>;

const WIDGET_LOADERS: Record<string, WidgetLoader> = {
  revenue_30d: loadRevenueWidget,
  orders_count: loadOrdersCount,
  customers_count: loadCustomersCount,
  top_products: loadTopProductsWidget,
  recent_orders: loadRecentOrders,
};

export function getWidgetLoader(widgetKey: string): WidgetLoader | undefined {
  return WIDGET_LOADERS[widgetKey];
}
