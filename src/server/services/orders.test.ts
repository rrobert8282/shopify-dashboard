import { beforeEach, describe, expect, it, vi } from "vitest";
import { shopifyGraphQL } from "@/server/shopify/client";
import { createDraftOrder } from "./orders";

vi.mock("@/server/shopify/client", () => ({ shopifyGraphQL: vi.fn() }));

const mockedGraphQL = vi.mocked(shopifyGraphQL);
const INPUT = { variantId: " gid://variant ", quantity: "2" };

function respond(draftOrder: { id: string } | null, messages: string[] = []) {
  mockedGraphQL.mockResolvedValue({
    draftOrderCreate: { draftOrder, userErrors: messages.map((message) => ({ message })) },
  });
}

describe("createDraftOrder", () => {
  beforeEach(() => mockedGraphQL.mockReset());

  it("creates a guest draft when no customer is given", async () => {
    respond({ id: "gid://draft" });

    expect(await createDraftOrder({ ...INPUT, customerId: " " })).toBe("gid://draft");
    expect(mockedGraphQL.mock.calls[0][1]).toEqual({
      input: { lineItems: [{ variantId: "gid://variant", quantity: 2 }] },
    });
  });

  it("links a customer", async () => {
    respond({ id: "gid://draft" });
    await createDraftOrder({ ...INPUT, customerId: " gid://customer " });

    expect(mockedGraphQL.mock.calls[0][1]).toMatchObject({
      input: { purchasingEntity: { customerId: "gid://customer" } },
    });
  });

  it.each(["0", "-1", "1.5", "two"])("rejects quantity %s before calling Shopify", async (quantity) => {
    await expect(createDraftOrder({ ...INPUT, quantity })).rejects.toThrow("Quantity must be a positive whole number");
    expect(mockedGraphQL).not.toHaveBeenCalled();
  });

  it("joins user errors", async () => {
    respond(null, ["One", "Two"]);
    await expect(createDraftOrder(INPUT)).rejects.toThrow("One, Two");
  });

  it("rejects an empty result", async () => {
    respond(null);
    await expect(createDraftOrder(INPUT)).rejects.toThrow("Shopify returned no draft order");
  });
});
