import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/server/db";
import { shopifyGraphQL } from "@/server/shopify/client";
import { DELETE_CUSTOMER_MUTATION } from "@/server/shopify/graphql/customers";
import { DELETE_DRAFT_ORDER_MUTATION } from "@/server/shopify/graphql/orders";
import { DELETE_PRODUCT_MUTATION } from "@/server/shopify/graphql/products";
import { resetDemoData } from "./demo-reset";

vi.mock("@/server/shopify/client", () => ({ shopifyGraphQL: vi.fn() }));
vi.mock("@/server/db", () => ({ prisma: { demoActivityLog: { findMany: vi.fn(), delete: vi.fn() } } }));

const mockedGraphQL = vi.mocked(shopifyGraphQL);
const deleteLog = vi.mocked(prisma.demoActivityLog.delete);

function logRows(...actions: string[]) {
  const rows = actions.map((action) => ({ id: `log-${action}`, action, shopifyGid: `gid-${action}` }));
  vi.mocked(prisma.demoActivityLog.findMany).mockResolvedValue(rows as never);
}

describe("resetDemoData", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockedGraphQL.mockResolvedValue({ result: { userErrors: [] } });
  });

  it("deletes draft orders before products before customers", async () => {
    logRows("customer_create", "product_create", "draft_order_create");

    expect(await resetDemoData()).toEqual({ deleted: 3, total: 3, errors: [] });
    expect(mockedGraphQL.mock.calls).toEqual([
      [DELETE_DRAFT_ORDER_MUTATION, { input: { id: "gid-draft_order_create" } }],
      [DELETE_PRODUCT_MUTATION, { input: { id: "gid-product_create" } }],
      [DELETE_CUSTOMER_MUTATION, { input: { id: "gid-customer_create" } }],
    ]);
    expect(deleteLog).toHaveBeenCalledTimes(3);
  });

  it("keeps rows that fail and continues", async () => {
    logRows("product_create", "customer_create");
    mockedGraphQL.mockRejectedValueOnce(new Error("Busy"));

    expect(await resetDemoData()).toEqual({
      deleted: 1,
      total: 2,
      errors: ["Failed to delete gid-product_create: Busy"],
    });
    expect(deleteLog.mock.calls).toEqual([[{ where: { id: "log-customer_create" } }]]);
  });

  it.each([
    [{ result: null }, "Shopify returned no cleanup payload"],
    [{ result: { userErrors: [{ message: "Gone" }] } }, "Gone"],
  ])("reports response %j", async (response, message) => {
    logRows("product_create");
    mockedGraphQL.mockResolvedValue(response);

    expect((await resetDemoData()).errors).toEqual([`Failed to delete gid-product_create: ${message}`]);
  });

  it("reports unknown actions", async () => {
    logRows("mystery");

    expect((await resetDemoData()).errors).toEqual(['No cleanup handler for action "mystery" (gid-mystery)']);
    expect(mockedGraphQL).not.toHaveBeenCalled();
  });
});
