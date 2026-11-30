import { prisma } from "@/server/db";
import { createCollection } from "@/server/services/collections";
import { createCustomer } from "@/server/services/customers";
import { createDraftOrder } from "@/server/services/orders";
import { createProduct } from "@/server/services/products";
import { getActionFields, type ActionField } from "@/shared/widgets/action-fields";

type ActionInput = Record<string, string>;

export interface Action {
  /** Stored in DemoActivityLog.action. */
  logAction: string;
  fields: ActionField[];
  /** Creates the resource and returns its Shopify gid. */
  run: (input: ActionInput) => Promise<string>;
}

const ACTIONS: Record<string, Omit<Action, "fields">> = {
  create_product: {
    logAction: "product_create",
    run: ({ title, price, stock }) => createProduct({ title, price, stock }),
  },
  create_collection: {
    logAction: "collection_create",
    run: ({ title }) => createCollection({ title }),
  },
  create_customer: { logAction: "customer_create", run: createCustomer },
  create_order: { logAction: "draft_order_create", run: createDraftOrder },
};

export function getAction(key: string): Action | undefined {
  const fields = getActionFields(key);
  return fields && { ...ACTIONS[key], fields };
}

/** Runs an action and logs the resource so a demo reset can delete it. */
export async function runAction({ run, logAction }: Action, input: ActionInput, userId: string): Promise<string> {
  const shopifyGid = await run(input);
  await prisma.demoActivityLog.create({ data: { userId, action: logAction, shopifyGid } });
  return shopifyGid;
}
