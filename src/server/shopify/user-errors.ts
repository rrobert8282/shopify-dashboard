export interface UserError {
  message: string;
}

export interface UserErrors {
  userErrors: UserError[];
}

/** Throws Shopify's `userErrors`, optionally prefixed with the failed step. */
export function assertNoUserErrors(errors: UserError[], step?: string) {
  if (errors.length === 0) return;

  const messages = errors.map((error) => error.message).join(", ");
  throw new Error(step ? `${step}: ${messages}` : messages);
}
