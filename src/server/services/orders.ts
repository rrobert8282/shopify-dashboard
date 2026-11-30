import { shopifyGraphQL } from "@/server/shopify/client";
import { CREATE_ORDER_MUTATION } from "@/server/shopify/graphql/orders";
import { assertNoUserErrors, type UserError } from "@/server/shopify/user-errors";

interface DraftOrderCreateResponse {
  draftOrderCreate: {
    draftOrder: { id: string } | null;
    userErrors: UserError[];
  };
}

export async function createDraftOrder(input: Record<string, string>): Promise<string> {
  const quantity = Number(input.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error("Quantity must be a positive whole number");
  }

  const customerId = input.customerId?.trim();

  const { draftOrderCreate } = await shopifyGraphQL<DraftOrderCreateResponse>(CREATE_ORDER_MUTATION, {
    input: {
      ...(customerId ? { purchasingEntity: { customerId } } : {}),
      lineItems: [{ variantId: input.variantId.trim(), quantity }],
    },
  });

  assertNoUserErrors(draftOrderCreate.userErrors);
  if (!draftOrderCreate.draftOrder) throw new Error("Shopify returned no draft order");

  return draftOrderCreate.draftOrder.id;
}
