import { createProductFull } from "@/lib/shopify/product-actions";
import { CREATE_COLLECTION_MUTATION } from "@/lib/shopify/mutations/create-collection";
import { CREATE_ORDER_MUTATION } from "@/lib/shopify/mutations/create-order";
import { CREATE_CUSTOMER_MUTATION } from "@/lib/shopify/mutations/create-customer";

export interface ActionField {
  name: string;
  label: string;
  type: "text" | "number" | "tel";
  required?: boolean;
}

export interface ActionDefinition {
  key: string; // matches the widget's key in WIDGET_CATALOG
  logAction: string; // stored in DemoActivityLog.action
  fields: ActionField[];
  // Simple path: one mutation. Use for straightforward creates
  // (create_collection, create_order).
  mutation?: string;
  buildVariables?: (input: Record<string, string>) => Record<string, unknown>;
  extractGid?: (raw: unknown) => string;
  // Custom path: for multi-step sequences (create_product needs
  // product create + variant price + inventory, three calls).
  execute?: (input: Record<string, string>) => Promise<string>;
}

export const ACTION_REGISTRY: Record<string, ActionDefinition> = {
  create_product: {
    key: "create_product",
    logAction: "product_create",
    fields: [
      { name: "title", label: "Product title", type: "text", required: true },
      { name: "price", label: "Price", type: "number", required: true },
      { name: "stock", label: "Stock", type: "number", required: true },
    ],
    execute: (input) =>
      createProductFull({ title: input.title, price: input.price, stock: input.stock }),
  },
  create_collection: {
    key: "create_collection",
    logAction: "collection_create",
    fields: [
      { name: "title", label: "Collection title", type: "text", required: true },
    ],
    mutation: CREATE_COLLECTION_MUTATION,
    buildVariables: (input) => ({ input: { title: input.title } }),
    extractGid: (raw) => {
      const data = raw as {
        collectionCreate: {
          collection: { id: string } | null;
          userErrors: { field: string[]; message: string }[];
        };
      };

      if (data.collectionCreate.userErrors.length > 0) {
        throw new Error(
          data.collectionCreate.userErrors.map((error) => error.message).join(", ")
        );
      }

      if (!data.collectionCreate.collection) {
        throw new Error("Shopify returned no collection");
      }

      return data.collectionCreate.collection.id;
    },
  },

  create_customer: {
    key: "create_customer",
    logAction: "customer_create",
    fields: [
      {
        name: "firstName",
        label: "First name",
        type: "text",
        required: true,
      },
      {
        name: "lastName",
        label: "Last name",
        type: "text",
        required: true,
      },
      {
        name: "email",
        label: "Email",
        type: "text",
        required: true,
      },
      {
        name: "phone",
        label: "Phone (optional, include country code)",
        type: "tel",
      },
    ],
    mutation: CREATE_CUSTOMER_MUTATION,
    buildVariables: (input) => {
      const phone = input.phone?.trim();

      return {
        input: {
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          email: input.email.trim(),
          ...(phone ? { phone } : {}),
        },
      };
    },
    extractGid: (raw) => {
      const data = raw as {
        customerCreate: {
          customer: { id: string } | null;
          userErrors: { field: string[]; message: string }[];
        };
      };

      if (data.customerCreate.userErrors.length > 0) {
        throw new Error(
          data.customerCreate.userErrors
            .map((error) => error.message)
            .join(", ")
        );
      }

      if (!data.customerCreate.customer) {
        throw new Error("Shopify returned no customer");
      }

      return data.customerCreate.customer.id;
    },
  },

  create_order: {
    key: "create_order",
    logAction: "draft_order_create",
    fields: [
      {
        name: "customerId",
        label: "Customer",
        type: "text",
      },
      {
        name: "variantId",
        label: "Product variant GID",
        type: "text",
        required: true,
      },
      {
        name: "quantity",
        label: "Quantity",
        type: "number",
        required: true,
      },
    ],
    mutation: CREATE_ORDER_MUTATION,
    buildVariables: (input) => {
      const quantity = Number(input.quantity);

      if (!Number.isInteger(quantity) || quantity < 1) {
        throw new Error("Quantity must be a positive whole number");
      }

      const customerId = input.customerId?.trim();

      return {
        input: {
          ...(customerId
            ? {
              purchasingEntity: {
                customerId,
              },
            }
            : {}),
          lineItems: [
            {
              variantId: input.variantId.trim(),
              quantity,
            },
          ],
        },
      };
    },
    extractGid: (raw) => {
      const data = raw as {
        draftOrderCreate: {
          draftOrder: { id: string } | null;
          userErrors: { field: string[]; message: string }[];
        };
      };

      if (data.draftOrderCreate.userErrors.length > 0) {
        throw new Error(
          data.draftOrderCreate.userErrors.map((error) => error.message).join(", ")
        );
      }

      if (!data.draftOrderCreate.draftOrder) {
        throw new Error("Shopify returned no draft order");
      }

      return data.draftOrderCreate.draftOrder.id;
    },
  },
};

export function getActionDefinition(key: string): ActionDefinition | undefined {
  return ACTION_REGISTRY[key];
}