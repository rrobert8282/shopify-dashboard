import { expect, PASSWORD, test } from "../support/fixtures";

test("login rejects wrong credentials", async ({ page }) => {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByPlaceholder("Email").fill("nobody@example.com");
  await page.getByPlaceholder("Password").fill("wrong");
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page.getByText("Invalid email or password")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("signup creates an account and opens the dashboard", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Sign up" }).click();
  await page.waitForURL("**/signup", { waitUntil: "networkidle" });

  await page.getByPlaceholder("Name (optional)").fill("Grace Hopper");
  await page.getByPlaceholder("Email").fill(`signup-${crypto.randomUUID()}@example.com`);
  await page.getByPlaceholder("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign up" }).click();

  await expect(page.getByText("Grace Hopper")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("signup shows server errors", async ({ page, user }) => {
  await page.context().clearCookies();
  await page.goto("/signup", { waitUntil: "networkidle" });
  await page.getByPlaceholder("Email").fill(user.email);
  await page.getByPlaceholder("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign up" }).click();

  await expect(page.getByText("An account with this email already exists")).toBeVisible();
});

test("logging out returns to login", async ({ page, user }) => {
  expect(user.id).toBeTruthy();
  await page.goto("/");
  await page.getByRole("button", { name: "Log out" }).click();

  await expect(page).toHaveURL(/\/login/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
});
