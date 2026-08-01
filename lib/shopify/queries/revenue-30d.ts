const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const thirtyDaysAgo = new Date(Date.now() - THIRTY_DAYS_MS).toISOString();

export const REVENUE_30D_QUERY = `
  query Revenue30d {
    orders(
      first: 250
      sortKey: CREATED_AT
      reverse: true
      query: "created_at:>='${thirtyDaysAgo}'"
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