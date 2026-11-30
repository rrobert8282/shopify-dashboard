export interface ActionField {
  name: string;
  label: string;
  type: "text" | "number" | "tel";
  required?: boolean;
}

/** Input fields of each create action, keyed by widget. */
const ACTION_FIELDS: Record<string, ActionField[]> = {
  create_product: [
    { name: "title", label: "Product title", type: "text", required: true },
    { name: "price", label: "Price", type: "number", required: true },
    { name: "stock", label: "Stock", type: "number", required: true },
  ],
  create_collection: [
    { name: "title", label: "Collection title", type: "text", required: true },
  ],
  create_customer: [
    { name: "firstName", label: "First name", type: "text", required: true },
    { name: "lastName", label: "Last name", type: "text", required: true },
    { name: "email", label: "Email", type: "text", required: true },
    { name: "phone", label: "Phone (optional, include country code)", type: "tel" },
  ],
  create_order: [
    { name: "customerId", label: "Customer", type: "text" },
    { name: "variantId", label: "Product variant GID", type: "text", required: true },
    { name: "quantity", label: "Quantity", type: "number", required: true },
  ],
};

export function getActionFields(key: string): ActionField[] | undefined {
  return Object.hasOwn(ACTION_FIELDS, key) ? ACTION_FIELDS[key] : undefined;
}
