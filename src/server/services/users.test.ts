import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/server/db";
import { createUser, verifyCredentials } from "./users";

vi.mock("@/server/db", () => ({ prisma: { user: { findUnique: vi.fn(), create: vi.fn() } } }));

const { findUnique, create } = vi.mocked(prisma.user);
const found = (user: object | null) => findUnique.mockResolvedValue(user as never);

describe("users service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("stores a hash and a null blank name", async () => {
    found(null);
    await createUser({ email: "a@b.c", password: "secret", name: "" });

    const { data } = create.mock.calls[0][0];
    expect(data).toMatchObject({ email: "a@b.c", name: null });
    expect(await bcrypt.compare("secret", data.passwordHash!)).toBe(true);
  });

  it("does not create a duplicate", async () => {
    found({ id: "u1" });

    expect(await createUser({ email: "a@b.c", password: "x" })).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });

  it("verifies credentials", async () => {
    const user = { id: "u1", passwordHash: await bcrypt.hash("secret", 4) };
    found(user);
    expect(await verifyCredentials("a@b.c", "secret")).toEqual(user);
    expect(await verifyCredentials("a@b.c", "wrong")).toBeNull();

    found({ id: "u2", passwordHash: null });
    expect(await verifyCredentials("a@b.c", "secret")).toBeNull();

    found(null);
    expect(await verifyCredentials("a@b.c", "secret")).toBeNull();
  });
});
