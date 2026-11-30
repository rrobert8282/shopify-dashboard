import { beforeEach, describe, expect, it, vi } from "vitest";
import { shopifyGraphQL } from "@/server/shopify/client";
import { listCollectionProducts, listCollections } from "./collections";
import { listCustomers } from "./customers";
import { listProducts } from "./products";

vi.mock("@/server/db", () => ({ prisma: {} }));
vi.mock("@/server/shopify/client", () => ({ shopifyGraphQL: vi.fn() }));

const respond = (data: object) => vi.mocked(shopifyGraphQL).mockResolvedValue(data);
const edges = (...nodes: object[]) => ({ edges: nodes.map((node) => ({ node })) });

describe("listing services", () => {
  beforeEach(() => vi.resetAllMocks());

  it("lists products by first variant and skips products without one", async () => {
    const variant = { id: "v1", price: "9.00", inventoryQuantity: 3, inventoryItem: { id: "i1" } };
    respond({
      products: edges({ id: "p1", title: "Mug", variants: edges(variant) }, { id: "p2", title: "Bare", variants: edges() }),
    });

    expect(await listProducts()).toEqual([
      { id: "p1", title: "Mug", variantId: "v1", inventoryItemId: "i1", price: "9.00", stock: 3 },
    ]);
  });

  it("lists customers with and without an email", async () => {
    respond({
      customers: edges(
        { id: "c1", displayName: "Ada", defaultEmailAddress: { emailAddress: "ada@example.com" } },
        { id: "c2", displayName: "Alan", defaultEmailAddress: null }
      ),
    });

    expect(await listCustomers()).toEqual([
      { id: "c1", displayName: "Ada", email: "ada@example.com" },
      { id: "c2", displayName: "Alan", email: null },
    ]);
  });

  it("lists collections", async () => {
    respond({ collections: edges({ id: "k1", title: "Summer" }) });
    expect(await listCollections()).toEqual([{ id: "k1", title: "Summer" }]);
  });

  it("lists collection products, or null for a missing collection", async () => {
    respond({ collection: { products: { nodes: [{ id: "p1", title: "Mug" }] } } });
    expect(await listCollectionProducts("k1")).toEqual([{ id: "p1", title: "Mug" }]);

    respond({ collection: null });
    expect(await listCollectionProducts("k1")).toBeNull();
  });
});
