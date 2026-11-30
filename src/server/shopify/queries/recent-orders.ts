import type { WidgetLimit } from "@/shared/widgets/config";

export function buildRecentOrdersQuery(
  limit: WidgetLimit = 5
): string {
  return `
    query RecentOrders {
      orders(first: ${limit}, sortKey: CREATED_AT, reverse: true) {
        edges {
          node {
            name
            totalPriceSet {
              shopMoney {
                amount
                currencyCode
              }
            }
          }
        }
      }
    }
  `;
}
