import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/server/db";
import { getLayout, saveLayout, saveWidgetConfig } from "./layout";

vi.mock("@/server/db", () => ({
  prisma: {
    $transaction: vi.fn(),
    user: { findUnique: vi.fn(), update: vi.fn() },
    userWidget: { findMany: vi.fn(), deleteMany: vi.fn(), upsert: vi.fn(), updateMany: vi.fn() },
  },
}));

const { user, userWidget } = vi.mocked(prisma, true);

describe("layout service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("returns normalized settings", async () => {
    userWidget.findMany.mockResolvedValue([{ widgetKey: "revenue_30d", config: { days: 1 } }] as never);
    user.findUnique.mockResolvedValue(null);

    expect(await getLayout("u1")).toEqual({
      layout: ["revenue_30d"],
      configs: { revenue_30d: { days: 30 } },
      initialized: false,
    });
  });

  it("saves unique widgets in order in one transaction", async () => {
    await saveLayout("u1", ["top_products", "orders_count", "top_products"]);

    expect(userWidget.deleteMany).toHaveBeenCalledWith({
      where: { userId: "u1", widgetKey: { notIn: ["top_products", "orders_count"] } },
    });
    expect(userWidget.upsert.mock.calls.map(([args]) => [args.create.widgetKey, args.update])).toEqual([
      ["top_products", { position: 0 }],
      ["orders_count", { position: 1 }],
    ]);
    expect(vi.mocked(prisma.$transaction).mock.calls[0][0]).toHaveLength(4);
  });

  it("saves normalized settings, or returns null for a missing widget", async () => {
    userWidget.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });

    expect(await saveWidgetConfig("u1", "top_products", { limit: 10, x: 1 })).toEqual({ limit: 10 });
    expect(await saveWidgetConfig("u1", "top_products", {})).toBeNull();
  });
});
