import type { WidgetDays } from "@/shared/widgets/config";

export const REVENUE_PAGE_QUERY = `
  query RevenueByRange($after: String, $searchQuery: String!) {
    orders(
      first: 250
      after: $after
      sortKey: CREATED_AT
      reverse: true
      query: $searchQuery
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
        endCursor
      }
    }
  }
`;

export function buildRevenueSearchQuery(
  days: WidgetDays = 30,
  now = Date.now()
): string {
  const rangeMs = days * 24 * 60 * 60 * 1000;
  const createdAfter = new Date(now - rangeMs).toISOString();

  return `created_at:>='${createdAfter}'`;
}