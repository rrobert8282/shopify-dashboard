import { prisma } from "@/server/db";
import { shopifyGraphQL } from "@/server/shopify/client";
import { DELETE_COLLECTION_MUTATION } from "@/server/shopify/graphql/collections";
import { DELETE_CUSTOMER_MUTATION } from "@/server/shopify/graphql/customers";
import { DELETE_DRAFT_ORDER_MUTATION } from "@/server/shopify/graphql/orders";
import { DELETE_PRODUCT_MUTATION } from "@/server/shopify/graphql/products";
import { assertNoUserErrors, type UserError } from "@/server/shopify/user-errors";

/** One entry per DemoActivityLog.action; lower priorities are deleted first. */
const CLEANUP: Record<string, { mutation: string; priority: number }> = {
  draft_order_create: { mutation: DELETE_DRAFT_ORDER_MUTATION, priority: 0 },
  product_create: { mutation: DELETE_PRODUCT_MUTATION, priority: 1 },
  collection_create: { mutation: DELETE_COLLECTION_MUTATION, priority: 1 },
  customer_create: { mutation: DELETE_CUSTOMER_MUTATION, priority: 2 },
};

const DEFAULT_PRIORITY = 1;

export interface ResetResult {
  deleted: number;
  total: number;
  errors: string[];
}

/** Deletes every resource in DemoActivityLog, keeping the rows that failed. */
export async function resetDemoData(): Promise<ResetResult> {
  const rows = await prisma.demoActivityLog.findMany();
  const priority = (action: string) => CLEANUP[action]?.priority ?? DEFAULT_PRIORITY;
  rows.sort((a, b) => priority(a.action) - priority(b.action));

  const errors: string[] = [];
  let deleted = 0;

  for (const { id, action, shopifyGid } of rows) {
    const cleanup = CLEANUP[action];
    if (!cleanup) {
      errors.push(`No cleanup handler for action "${action}" (${shopifyGid})`);
      continue;
    }

    try {
      await deleteResource(cleanup.mutation, shopifyGid);
      await prisma.demoActivityLog.delete({ where: { id } });
      deleted++;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`Failed to delete ${shopifyGid}: ${message}`);
    }
  }

  return { deleted, total: rows.length, errors };
}

async function deleteResource(mutation: string, id: string) {
  const response = await shopifyGraphQL<Record<string, { userErrors?: UserError[] } | null>>(mutation, {
    input: { id },
  });

  const [payload] = Object.values(response ?? {});
  if (!payload) throw new Error("Shopify returned no cleanup payload");
  assertNoUserErrors(payload.userErrors ?? []);
}
