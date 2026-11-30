import { expect, it, vi } from "vitest";
import { prisma } from "@/server/db";
import { GET } from "./route";

vi.mock("@/server/db", () => ({ prisma: { $queryRaw: vi.fn() } }));

it("reports an unavailable database", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(prisma.$queryRaw).mockRejectedValue(new Error("down"));

  const response = await GET();

  expect(response.status).toBe(503);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toMatchObject({ status: "error", database: "unavailable" });
});
