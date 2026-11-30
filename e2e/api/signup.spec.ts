import bcrypt from "bcryptjs";
import { expect, test } from "../support/fixtures";
import { expectJson } from "../support/expectations";

const newEmail = () => `signup-${crypto.randomUUID()}@example.com`;

test("creates a user with a hashed password", async ({ anonymous, db }) => {
  const email = newEmail();
  const response = await anonymous.post("/api/auth/signup", { data: { email, password: "secret", name: "New" } });
  const user = await db.user.findUniqueOrThrow({ where: { email } });

  await expectJson(response, 200, { id: user.id, email });
  expect(user).toMatchObject({ name: "New", dashboardInitialized: false });
  expect(await bcrypt.compare("secret", user.passwordHash!)).toBe(true);
});

test("stores a blank name as null", async ({ anonymous, db }) => {
  const email = newEmail();
  await anonymous.post("/api/auth/signup", { data: { email, password: "secret", name: "" } });

  expect((await db.user.findUniqueOrThrow({ where: { email } })).name).toBeNull();
});

test("requires an email and password", async ({ anonymous }) => {
  const expected = { error: "Email and password are required" };

  await expectJson(await anonymous.post("/api/auth/signup", { data: { email: newEmail() } }), 400, expected);
  await expectJson(await anonymous.post("/api/auth/signup", { data: { password: "secret" } }), 400, expected);
  await expectJson(await anonymous.post("/api/auth/signup"), 400, expected);
});

test("rejects a duplicate email", async ({ anonymous, user }) => {
  const response = await anonymous.post("/api/auth/signup", { data: { email: user.email, password: "x" } });

  await expectJson(response, 409, { error: "An account with this email already exists" });
});

test("a null body is a server error", async ({ anonymous }) => {
  const response = await anonymous.post("/api/auth/signup", {
    headers: { "Content-Type": "application/json" },
    data: "null",
  });
  expect(response.status()).toBe(500);
});
