import { shopifyGraphQL } from "@/server/shopify/client";
import { nodesOf, type Edges } from "@/server/shopify/edges";
import { CREATE_CUSTOMER_MUTATION, LIST_CUSTOMERS_QUERY } from "@/server/shopify/graphql/customers";
import { assertNoUserErrors, type UserErrors } from "@/server/shopify/user-errors";
import { invalidateWidgetCache } from "@/server/widgets/cache";
import type { CustomerOption } from "@/shared/shopify-options";

interface CustomerCreateResponse {
  customerCreate: UserErrors & { customer: { id: string } | null };
}

interface ListedCustomer {
  id: string;
  displayName: string;
  defaultEmailAddress: { emailAddress: string } | null;
}

export async function listCustomers(): Promise<CustomerOption[]> {
  const { customers } = await shopifyGraphQL<{ customers: Edges<ListedCustomer> }>(LIST_CUSTOMERS_QUERY);

  return nodesOf(customers).map(({ id, displayName, defaultEmailAddress }) => ({
    id,
    displayName,
    email: defaultEmailAddress?.emailAddress ?? null,
  }));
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

  invalidateWidgetCache(["customers_count"]);
  return customerCreate.customer.id;
}
