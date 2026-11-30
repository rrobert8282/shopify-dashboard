import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { createUser } from "@/server/services/users";
import { POST } from "./route";

vi.mock("@/server/auth", () => ({ auth: vi.fn() }));
vi.mock("@/server/db", () => ({ prisma: {} }));
vi.mock("@/server/services/users", () => ({ createUser: vi.fn() }));

afterEach(() => vi.unstubAllEnvs());

it("refuses signups when they are disabled", async () => {
  vi.stubEnv("DISABLE_SIGNUP", "true");
  const response = await POST(new NextRequest("http://localhost/api/auth/signup", { method: "POST" }), {});

  expect(response.status).toBe(403);
  expect(await response.json()).toEqual({ error: "Signup is disabled on this deployment." });
  expect(createUser).not.toHaveBeenCalled();
});
