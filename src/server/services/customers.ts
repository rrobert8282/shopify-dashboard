import { shopifyGraphQL } from "@/server/shopify/client";
import { CREATE_CUSTOMER_MUTATION } from "@/server/shopify/graphql/customers";
import { assertNoUserErrors, type UserError } from "@/server/shopify/user-errors";

interface CustomerCreateResponse {
  customerCreate: {
    customer: { id: string } | null;
    userErrors: UserError[];
  };
}

export async function createCustomer(input: Record<string, string>): Promise<string> {
  const phone = input.phone?.trim();

  const { customerCreate } = await shopifyGraphQL<CustomerCreateResponse>(CREATE_CUSTOMER_MUTATION, {
    input: {
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      email: input.email.trim(),
      ...(phone ? { phone } : {}),
    },
  });

  assertNoUserErrors(customerCreate.userErrors);
  if (!customerCreate.customer) throw new Error("Shopify returned no customer");

  return customerCreate.customer.id;
}
