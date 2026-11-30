import { createCollectionFull } from "@/server/services/collections";
import { createCustomer } from "@/server/services/customers";
import { createDraftOrder } from "@/server/services/orders";
import { createProductFull } from "@/server/services/products";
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
    run: ({ title, price, stock }) => createProductFull({ title, price, stock }),
  },
  create_collection: {
    logAction: "collection_create",
    run: ({ title }) => createCollectionFull({ title }),
  },
  create_customer: { logAction: "customer_create", run: createCustomer },
  create_order: { logAction: "draft_order_create", run: createDraftOrder },
};

export function getAction(key: string): Action | undefined {
  const fields = getActionFields(key);
  return fields && { ...ACTIONS[key], fields };
}
