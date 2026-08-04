import type { WidgetDays } from "@/lib/widgets/config";

export function buildRevenueQuery(days: WidgetDays = 30): string {
  const rangeMs = days * 24 * 60 * 60 * 1000;
  const createdAfter = new Date(Date.now() - rangeMs).toISOString();

  return `
    query RevenueByRange {
      orders(
        first: 250
        sortKey: CREATED_AT
        reverse: true
        query: "created_at:>='${createdAfter}'"
      ) {
        nodes {
          totalPriceSet {
            shopMoney {
              amount
            }
          }
        }
        pageInfo {
          hasNextPage
        }
      }
    }
  `;
}

export const REVENUE_30D_QUERY = buildRevenueQuery(30);