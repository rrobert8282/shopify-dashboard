import { describe, it, expect, vi, beforeEach } from "vitest";
import { createProduct, deleteProduct, updateProduct } from "./products";
import { prisma } from "@/server/db";
import { shopifyGraphQL } from "@/server/shopify/client";
import {
  CREATE_PRODUCT_MUTATION,
  DELETE_PRODUCT_MUTATION,
  UPDATE_PRODUCT_MUTATION,
  UPDATE_VARIANT_PRICE_MUTATION,
} from "@/server/shopify/graphql/products";
import {
  SET_INVENTORY_TRACKED_MUTATION,
  ACTIVATE_INVENTORY_MUTATION,
  SET_INVENTORY_MUTATION,
  GET_INVENTORY_QUANTITY_QUERY,
  PRIMARY_LOCATION_QUERY,
} from "@/server/shopify/graphql/inventory";
import {
  GET_PUBLICATIONS_QUERY,
  PUBLISH_TO_ONLINE_STORE_MUTATION,
} from "@/server/shopify/graphql/publications";
import { ActionValidationError } from "@/server/action-errors";


vi.mock("@/server/db", () => ({ prisma: { demoActivityLog: { deleteMany: vi.fn() } } }));

vi.mock("@/server/shopify/client", () => ({
  shopifyGraphQL: vi.fn(),
}));

const mockedShopifyGraphQL = shopifyGraphQL as unknown as ReturnType<typeof vi.fn>;

const PRODUCT_ID = "gid://shopify/Product/1";
const VARIANT_ID = "gid://shopify/ProductVariant/1";
const INVENTORY_ITEM_ID = "gid://shopify/InventoryItem/1";
const LOCATION_ID = "gid://shopify/Location/1";

function baseResponses(overrides: Record<string, unknown> = {}) {
  return {
    [CREATE_PRODUCT_MUTATION]: {
      productCreate: {
        product: {
          id: PRODUCT_ID,
          title: "Test product",
          variants: {
            edges: [{ node: { id: VARIANT_ID, inventoryItem: { id: INVENTORY_ITEM_ID } } }],
          },
        },
        userErrors: [],
      },
    },
    [UPDATE_PRODUCT_MUTATION]: {
      productUpdate: {
        product: { id: PRODUCT_ID, title: "Updated title" },
        userErrors: [],
      },
    },
    [UPDATE_VARIANT_PRICE_MUTATION]: {
      productVariantsBulkUpdate: {
        productVariants: [{ id: VARIANT_ID, price: "19.99" }],
        userErrors: [],
      },
    },
    [SET_INVENTORY_TRACKED_MUTATION]: {
      inventoryItemUpdate: {
        inventoryItem: { id: INVENTORY_ITEM_ID, tracked: true },
        userErrors: [],
      },
    },
    [ACTIVATE_INVENTORY_MUTATION]: {
      inventoryActivate: {
        inventoryLevel: { id: "gid://shopify/InventoryLevel/1", quantities: [{ name: "available", quantity: 10 }] },
        userErrors: [],
      },
    },
    [PRIMARY_LOCATION_QUERY]: {
      locations: { edges: [{ node: { id: LOCATION_ID } }] },
    },
    [GET_INVENTORY_QUANTITY_QUERY]: {
      inventoryItem: {
        inventoryLevel: { quantities: [{ name: "available", quantity: 5 }] },
      },
    },
    [SET_INVENTORY_MUTATION]: {
      inventorySetQuantities: { userErrors: [] },
    },
    [GET_PUBLICATIONS_QUERY]: {
      publications: {
        edges: [
          {
            node: {
              id: "gid://shopify/Publication/1",
              name: "Online Store",
            },
          },
        ],
      },
    },

    [PUBLISH_TO_ONLINE_STORE_MUTATION]: {
      publishablePublish: {
        userErrors: [],
      },
    },
    ...overrides,
  };
}

function mockWith(overrides: Record<string, unknown> = {}) {
  const responses: Record<string, unknown> = baseResponses(overrides);
  mockedShopifyGraphQL.mockImplementation((query: string) => {
    if (!(query in responses)) {
      throw new Error(`Unexpected query in test mock: ${query.slice(0, 60)}...`);
    }
    return Promise.resolve(responses[query]);
  });
}

beforeEach(() => {
  mockedShopifyGraphQL.mockReset();
});

describe("createProduct", () => {
  it("creates a product and returns its id on the happy path", async () => {
    mockWith();
    const result = await createProduct({ title: "New product", price: "19.99", stock: "10" });
    expect(result).toBe(PRODUCT_ID);
  });

  it("calls productCreate, setPrice, ensureTracked, and inventoryActivate — not inventorySetQuantities", async () => {
    mockWith();
    await createProduct({ title: "New product", price: "19.99", stock: "10" });

    const calledQueries = mockedShopifyGraphQL.mock.calls.map((call) => call[0]);
    expect(calledQueries).toContain(CREATE_PRODUCT_MUTATION);
    expect(calledQueries).toContain(UPDATE_VARIANT_PRICE_MUTATION);
    expect(calledQueries).toContain(SET_INVENTORY_TRACKED_MUTATION);
    expect(calledQueries).toContain(ACTIVATE_INVENTORY_MUTATION);
    // Real bug from this project: create must NOT use inventorySetQuantities —
    // inventoryActivate fails with "already active" if you mix the two paths.
    expect(calledQueries).not.toContain(SET_INVENTORY_MUTATION);
  });

  it("passes the exact stock number to inventoryActivate as 'available'", async () => {
    mockWith();
    await createProduct({ title: "New product", price: "19.99", stock: "42" });

    const activateCall = mockedShopifyGraphQL.mock.calls.find((call) => call[0] === ACTIVATE_INVENTORY_MUTATION);
    expect(activateCall?.[1]).toMatchObject({ available: 42 });
  });

  it("throws when productCreate returns userErrors", async () => {
    mockWith({
      [CREATE_PRODUCT_MUTATION]: {
        productCreate: { product: null, userErrors: [{ field: ["title"], message: "Title can't be blank" }] },
      },
    });
    await expect(createProduct({ title: "", price: "19.99", stock: "10" })).rejects.toThrow(
      "Title can't be blank"
    );
  });

  it("throws when productCreate returns no product and no errors", async () => {
    mockWith({
      [CREATE_PRODUCT_MUTATION]: { productCreate: { product: null, userErrors: [] } },
    });
    await expect(createProduct({ title: "x", price: "1", stock: "1" })).rejects.toThrow(
      "Shopify returned no product"
    );
  });

  it("throws when the created product has no default variant", async () => {
    mockWith({
      [CREATE_PRODUCT_MUTATION]: {
        productCreate: {
          product: { id: PRODUCT_ID, title: "x", variants: { edges: [] } },
          userErrors: [],
        },
      },
    });
    await expect(createProduct({ title: "x", price: "1", stock: "1" })).rejects.toThrow(
      "Created product has no default variant"
    );
  });

  it("throws when setting price returns userErrors", async () => {
    mockWith({
      [UPDATE_VARIANT_PRICE_MUTATION]: {
        productVariantsBulkUpdate: { productVariants: [], userErrors: [{ field: ["price"], message: "Invalid price" }] },
      },
    });
    await expect(createProduct({ title: "x", price: "-1", stock: "1" })).rejects.toThrow("Invalid price");
  });

  it("throws when enabling tracking returns userErrors", async () => {
    mockWith({
      [SET_INVENTORY_TRACKED_MUTATION]: {
        inventoryItemUpdate: { inventoryItem: null, userErrors: [{ message: "Tracking failed" }] },
      },
    });
    await expect(createProduct({ title: "x", price: "1", stock: "1" })).rejects.toThrow("Tracking failed");
  });

  it("throws when inventoryActivate returns userErrors", async () => {
    mockWith({
      [ACTIVATE_INVENTORY_MUTATION]: {
        inventoryActivate: {
          inventoryLevel: null,
          userErrors: [
            {
              field: [],
              message:
                "Not allowed to set available quantity when the item is already active at the location.",
            },
          ],
        },
      },
    });

    await expect(
      createProduct({
        title: "x",
        price: "1",
        stock: "1",
      })
    ).rejects.toThrow("already active");
  });

  it("rejects negative stock before creating anything in Shopify", async () => {
    await expect(
      createProduct({
        title: "Invalid product",
        price: "19.99",
        stock: "-1",
      })
    ).rejects.toBeInstanceOf(ActionValidationError);

    expect(mockedShopifyGraphQL).not.toHaveBeenCalled();
  });
});

describe("updateProduct", () => {
  it("updates a product and returns its id on the happy path", async () => {
    mockWith();
    const result = await updateProduct({ productId: PRODUCT_ID, variantId: VARIANT_ID, inventoryItemId: INVENTORY_ITEM_ID }, {
      title: "Updated",
      price: "24.99",
      stock: "8",
    });
    expect(result).toBe(PRODUCT_ID);
  });

  it("calls inventorySetQuantities — not inventoryActivate", async () => {
    mockWith();
    await updateProduct({ productId: PRODUCT_ID, variantId: VARIANT_ID, inventoryItemId: INVENTORY_ITEM_ID }, { title: "x", price: "1", stock: "1" });

    const calledQueries = mockedShopifyGraphQL.mock.calls.map((call) => call[0]);
    expect(calledQueries).toContain(SET_INVENTORY_MUTATION);
    // Real bug from this project: reusing inventoryActivate on an
    // already-active item fails — edit must always use the
    // compare-and-swap mutation instead.
    expect(calledQueries).not.toContain(ACTIVATE_INVENTORY_MUTATION);
  });

  it("queries current quantity and passes it as changeFromQuantity", async () => {
    mockWith({
      [GET_INVENTORY_QUANTITY_QUERY]: {
        inventoryItem: { inventoryLevel: { quantities: [{ name: "available", quantity: 17 }] } },
      },
    });
    await updateProduct({ productId: PRODUCT_ID, variantId: VARIANT_ID, inventoryItemId: INVENTORY_ITEM_ID }, { title: "x", price: "1", stock: "20" });

    const setCall = mockedShopifyGraphQL.mock.calls.find((call) => call[0] === SET_INVENTORY_MUTATION);
    const quantities = (setCall?.[1] as { input: { quantities: { changeFromQuantity: number; quantity: number }[] } })
      .input.quantities;
    expect(quantities[0].changeFromQuantity).toBe(17);
    expect(quantities[0].quantity).toBe(20);
  });

  it("falls back to changeFromQuantity 0 when no inventory level exists yet", async () => {
    // Real edge case: an item that's tracked but has no InventoryLevel
    // record at this location — getCurrentQuantity must not crash, and
    // must treat "no record" as 0, not throw or pass undefined.
    mockWith({
      [GET_INVENTORY_QUANTITY_QUERY]: { inventoryItem: { inventoryLevel: null } },
    });
    await updateProduct({ productId: PRODUCT_ID, variantId: VARIANT_ID, inventoryItemId: INVENTORY_ITEM_ID }, { title: "x", price: "1", stock: "5" });

    const setCall = mockedShopifyGraphQL.mock.calls.find((call) => call[0] === SET_INVENTORY_MUTATION);
    const quantities = (setCall?.[1] as { input: { quantities: { changeFromQuantity: number }[] } }).input.quantities;
    expect(quantities[0].changeFromQuantity).toBe(0);
  });

  it("throws when productUpdate returns userErrors", async () => {
    mockWith({
      [UPDATE_PRODUCT_MUTATION]: {
        productUpdate: { product: null, userErrors: [{ field: ["title"], message: "Title can't be blank" }] },
      },
    });
    await expect(
      updateProduct({ productId: PRODUCT_ID, variantId: VARIANT_ID, inventoryItemId: INVENTORY_ITEM_ID }, { title: "", price: "1", stock: "1" })
    ).rejects.toThrow("Title can't be blank");
  });

  it("throws when inventorySetQuantities returns userErrors", async () => {
    mockWith({
      [SET_INVENTORY_MUTATION]: {
        inventorySetQuantities: {
          userErrors: [{ field: [], message: "The changeFromQuantity argument no longer matches the persisted quantity." }],
        },
      },
    });
    await expect(
      updateProduct({ productId: PRODUCT_ID, variantId: VARIANT_ID, inventoryItemId: INVENTORY_ITEM_ID }, { title: "x", price: "1", stock: "1" })
    ).rejects.toThrow("changeFromQuantity");
  });

  it("generates a fresh idempotency key on each call, not a reused one", async () => {
    mockWith();
    await updateProduct({ productId: PRODUCT_ID, variantId: VARIANT_ID, inventoryItemId: INVENTORY_ITEM_ID }, { title: "x", price: "1", stock: "1" });
    const firstKey = (
      mockedShopifyGraphQL.mock.calls.find((call) => call[0] === SET_INVENTORY_MUTATION)?.[1] as {
        idempotencyKey: string;
      }
    ).idempotencyKey;

    mockedShopifyGraphQL.mockClear();
    mockWith();
    await updateProduct({ productId: PRODUCT_ID, variantId: VARIANT_ID, inventoryItemId: INVENTORY_ITEM_ID }, { title: "x", price: "1", stock: "1" });
    const secondKey = (
      mockedShopifyGraphQL.mock.calls.find((call) => call[0] === SET_INVENTORY_MUTATION)?.[1] as {
        idempotencyKey: string;
      }
    ).idempotencyKey;

    expect(firstKey).not.toBe(secondKey);
  });
  it("rejects negative stock before updating anything in Shopify", async () => {
    await expect(
      updateProduct({ productId: PRODUCT_ID, variantId: VARIANT_ID, inventoryItemId: INVENTORY_ITEM_ID },
        {
          title: "Invalid update",
          price: "19.99",
          stock: "-1",
        }
      )
    ).rejects.toBeInstanceOf(ActionValidationError);

    expect(mockedShopifyGraphQL).not.toHaveBeenCalled();
  });
});

describe("deleteProduct", () => {
  const deleteLogs = vi.mocked(prisma.demoActivityLog.deleteMany);

  beforeEach(() => vi.resetAllMocks());

  it("deletes the product and its demo log", async () => {
    mockedShopifyGraphQL.mockResolvedValue({ productDelete: { userErrors: [] } });
    await deleteProduct(PRODUCT_ID);

    expect(mockedShopifyGraphQL).toHaveBeenCalledWith(DELETE_PRODUCT_MUTATION, { input: { id: PRODUCT_ID } });
    expect(deleteLogs).toHaveBeenCalledWith({ where: { shopifyGid: PRODUCT_ID } });
  });

  it("keeps the log when Shopify refuses", async () => {
    mockedShopifyGraphQL.mockResolvedValue({ productDelete: { userErrors: [{ message: "In use" }] } });

    await expect(deleteProduct(PRODUCT_ID)).rejects.toThrow("In use");
    expect(deleteLogs).not.toHaveBeenCalled();
  });
});
