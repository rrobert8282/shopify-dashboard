import { beforeEach, describe, expect, it, vi } from "vitest";
import { shopifyGraphQL } from "@/server/shopify/client";
import { createCustomer } from "./customers";

vi.mock("@/server/shopify/client", () => ({ shopifyGraphQL: vi.fn() }));

const mockedGraphQL = vi.mocked(shopifyGraphQL);
const INPUT = { firstName: " Ada ", lastName: " Lovelace ", email: " ada@example.com " };

function respond(customer: { id: string } | null, messages: string[] = []) {
  mockedGraphQL.mockResolvedValue({ customerCreate: { customer, userErrors: messages.map((message) => ({ message })) } });
}

describe("createCustomer", () => {
  beforeEach(() => mockedGraphQL.mockReset());

  it("trims its input, omits a blank phone, and returns the id", async () => {
    respond({ id: "gid://customer" });

    expect(await createCustomer({ ...INPUT, phone: " " })).toBe("gid://customer");
    expect(mockedGraphQL.mock.calls[0][1]).toEqual({
      input: { firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" },
    });
  });

  it("includes a trimmed phone", async () => {
    respond({ id: "gid://customer" });
    await createCustomer({ ...INPUT, phone: " +1555 " });

    expect(mockedGraphQL.mock.calls[0][1]).toMatchObject({ input: { phone: "+1555" } });
  });

  it("joins user errors", async () => {
    respond(null, ["Email taken", "Phone invalid"]);
    await expect(createCustomer(INPUT)).rejects.toThrow("Email taken, Phone invalid");
  });

  it("rejects an empty result", async () => {
    respond(null);
    await expect(createCustomer(INPUT)).rejects.toThrow("Shopify returned no customer");
  });
});
