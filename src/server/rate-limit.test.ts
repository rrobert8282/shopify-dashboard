import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/server/db";
import { checkRateLimit } from "./rate-limit";

vi.mock("@/server/db", () => ({ prisma: { rateLimitEvent: { count: vi.fn(), create: vi.fn() } } }));

const { count, create } = vi.mocked(prisma.rateLimitEvent);

describe("checkRateLimit", () => {
  beforeEach(() => vi.resetAllMocks());

  it("records an action under the limit", async () => {
    count.mockResolvedValue(4 as never);

    expect(await checkRateLimit("u1", "reset")).toBe(true);
    expect(create).toHaveBeenCalledWith({ data: { userId: "u1", action: "reset" } });
  });

  it("refuses without recording at the limit", async () => {
    count.mockResolvedValue(5 as never);

    expect(await checkRateLimit("u1", "action")).toBe(false);
    expect(create).not.toHaveBeenCalled();
  });

  it("counts the last minute across every action", async () => {
    vi.useFakeTimers({ now: 100_000 });
    count.mockResolvedValue(0 as never);
    await checkRateLimit("u1", "action");
    vi.useRealTimers();

    expect(count).toHaveBeenCalledWith({ where: { userId: "u1", createdAt: { gte: new Date(40_000) } } });
  });
});
