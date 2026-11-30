import { shopifyGraphQL } from "@/server/shopify/client";
import { CREATE_CUSTOMER_MUTATION } from "@/server/shopify/mutations/create-customer";

interface CustomerCreateResponse {
  customerCreate: {
    customer: { id: string } | null;
    userErrors: { message: string }[];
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

  if (customerCreate.userErrors.length > 0) {
    throw new Error(customerCreate.userErrors.map((error) => error.message).join(", "));
  }
  if (!customerCreate.customer) throw new Error("Shopify returned no customer");

  return customerCreate.customer.id;
}
