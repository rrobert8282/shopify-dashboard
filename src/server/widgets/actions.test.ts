import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/server/db";
import { createCollection } from "@/server/services/collections";
import { createProduct } from "@/server/services/products";
import { getAction, runAction } from "./actions";

vi.mock("@/server/db", () => ({ prisma: { demoActivityLog: { create: vi.fn() } } }));
vi.mock("@/server/services/collections", () => ({ createCollection: vi.fn() }));
vi.mock("@/server/services/products", () => ({ createProduct: vi.fn() }));

const createLog = vi.mocked(prisma.demoActivityLog.create);

describe("actions", () => {
  beforeEach(() => vi.resetAllMocks());

  it.each([
    ["create_product", "product_create"],
    ["create_collection", "collection_create"],
    ["create_customer", "customer_create"],
    ["create_order", "draft_order_create"],
  ])("%s is logged as %s", (key, logAction) => {
    expect(getAction(key)).toMatchObject({ logAction, fields: expect.any(Array), run: expect.any(Function) });
  });

  it.each(["edit_product", "orders_count", "nope", "constructor"])("has no action for %s", (key) => {
    expect(getAction(key)).toBeUndefined();
  });

  it("runs and logs the created resource", async () => {
    vi.mocked(createProduct).mockResolvedValue("gid://product");
    const input = { title: "Mug", price: "1", stock: "2" };

    expect(await runAction(getAction("create_product")!, { ...input, extra: "x" }, "u1")).toBe("gid://product");
    expect(createProduct).toHaveBeenCalledWith(input);
    expect(createLog).toHaveBeenCalledWith({
      data: { userId: "u1", action: "product_create", shopifyGid: "gid://product" },
    });
  });

  it("does not log failures", async () => {
    vi.mocked(createCollection).mockRejectedValue(new Error("No"));

    await expect(runAction(getAction("create_collection")!, { title: "X" }, "u1")).rejects.toThrow("No");
    expect(createLog).not.toHaveBeenCalled();
  });
});
