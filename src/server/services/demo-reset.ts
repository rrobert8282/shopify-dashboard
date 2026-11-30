import { prisma } from "@/server/db";
import { shopifyGraphQL } from "@/server/shopify/client";
import { DELETE_PRODUCT_MUTATION } from "@/server/shopify/mutations/delete-product";
import { DELETE_COLLECTION_MUTATION } from "@/server/shopify/mutations/delete-collection";
import { DELETE_DRAFT_ORDER_MUTATION } from "@/server/shopify/mutations/delete-draft-order";
import { DELETE_CUSTOMER_MUTATION } from "@/server/shopify/mutations/delete-customer";

interface CleanupHandler {
  deleteMutation: string;
  buildVariables: (gid: string) => Record<string, unknown>;
}

// One entry per DemoActivityLog.action value.

const CLEANUP_REGISTRY: Record<string, CleanupHandler> = {
  product_create: {
    deleteMutation: DELETE_PRODUCT_MUTATION,
    buildVariables: (gid) => ({ input: { id: gid } }),
  },
  collection_create: {
    deleteMutation: DELETE_COLLECTION_MUTATION,
    buildVariables: (gid) => ({ input: { id: gid } }),
  },
  draft_order_create: {
    deleteMutation: DELETE_DRAFT_ORDER_MUTATION,
    buildVariables: (gid) => ({ input: { id: gid } }),
  },
  customer_create: {
    deleteMutation: DELETE_CUSTOMER_MUTATION,
    buildVariables: (gid) => ({ input: { id: gid } }),
  },
};

export interface ResetResult {
  deleted: number;
  total: number;
  errors: string[];
}

/**
 * Deletes every resource tracked in DemoActivityLog and clears those
 * rows. Designed to be called identically from a manual "reset" API
 * route (now) or a scheduled job (later) — no changes needed to this
 * function to switch triggers, only to what calls it.
 */
function assertNoUserErrors(raw: unknown) {
  if (!raw || typeof raw !== "object") {
    throw new Error("Shopify returned an invalid cleanup response");
  }

  const payload = Object.values(raw as Record<string, unknown>)[0];

  if (!payload || typeof payload !== "object") {
    throw new Error("Shopify returned no cleanup payload");
  }

  const userErrors =
    (payload as {
      userErrors?: { message: string }[];
    }).userErrors ?? [];

  if (userErrors.length > 0) {
    throw new Error(userErrors.map((error) => error.message).join(", "));
  }
}

export async function resetDemoData(): Promise<ResetResult> {
  const rows = await prisma.demoActivityLog.findMany();
  const cleanupPriority: Record<string, number> = {
    draft_order_create: 0,
    product_create: 1,
    collection_create: 1,
    customer_create: 2,
  };

  rows.sort(
    (a, b) =>
      (cleanupPriority[a.action] ?? 1) -
      (cleanupPriority[b.action] ?? 1)
  );

  const errors: string[] = [];
  let deleted = 0;

  for (const row of rows) {
    const handler = CLEANUP_REGISTRY[row.action];
    if (!handler) {
      errors.push(`No cleanup handler for action "${row.action}" (${row.shopifyGid})`);
      continue;
    }

    try {
      const raw = await shopifyGraphQL<Record<string, unknown>>(
        handler.deleteMutation,
        handler.buildVariables(row.shopifyGid)
      );
      assertNoUserErrors(raw);

      await prisma.demoActivityLog.delete({ where: { id: row.id } });
      deleted++;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`Failed to delete ${row.shopifyGid}: ${message}`);
    }
  }

  return { deleted, total: rows.length, errors };
}